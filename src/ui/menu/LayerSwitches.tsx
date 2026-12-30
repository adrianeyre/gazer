import type { ReactNode } from 'react'
import type { Place } from '../../astro/place.ts'
import { HAS_PLANES } from '../../data/features.ts'
import { FULL_CATALOGUE_SIZE } from '../../data/satellites/celestrak.ts'
import { findGlobeAircraft } from '../../scene/globe/globe-objects.ts'
import { findAircraft } from '../../scene/sky-aircraft.ts'
import { isAboveHorizon } from '../../scene/sky-satellites.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useLayerStore, type Layer } from '../../store/layer-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { switchCatalogue, useSatelliteStore, visitSatellites } from '../../store/satellite-store.ts'
import type { MainView } from '../../store/view-store.ts'
import { text } from '../../text/text.ts'
import { Switch } from '../Switch.tsx'
import { formatNumber } from '../units.ts'

interface Filter {
  layer: Layer
  /** The views that it changes besides the Sky View. */
  alsoIn?: readonly MainView[]
  /** Whether it changes nothing in the Sky View. */
  isGlobeOnly?: boolean
  /** What must be on too for this to do anything. */
  needs?: readonly Layer[]
}

const FILTERS: readonly Filter[] = [
  { layer: 'aircraft', alsoIn: ['globe'] },
  { layer: 'satellites', alsoIn: ['globe'] },
  { layer: 'planets' },
  { layer: 'stars' },
  { layer: 'constellations' },
  { layer: 'borders', alsoIn: ['globe'], isGlobeOnly: true },
  { layer: 'countryNames', alsoIn: ['globe'], isGlobeOnly: true, needs: ['labels'] },
  { layer: 'cities', alsoIn: ['globe'], isGlobeOnly: true },
  { layer: 'labels', alsoIn: ['globe', 'solar'] },
  { layer: 'grid' },
]
/** The groups, whose rules are in `satellite-kind.ts`. */
const SATELLITE_GROUPS: readonly Filter[] = [
  { layer: 'spaceStations', needs: ['satellites'] },
  { layer: 'starlink', needs: ['satellites'] },
  { layer: 'navigation', needs: ['satellites'] },
  { layer: 'weather', needs: ['satellites'] },
  { layer: 'otherSatellites', needs: ['satellites'] },
]
const DETAILS: readonly Filter[] = [
  { layer: 'constellationLines', needs: ['constellations'] },
  { layer: 'constellationNames', needs: ['constellations', 'labels'] },
  { layer: 'starNames', needs: ['stars', 'labels'] },
]

/** Switches the parts of a view on and off. */
export function LayerSwitches({ view }: { view: MainView }) {
  const filters = FILTERS.filter(
    ({ layer, alsoIn, isGlobeOnly }) =>
      ((view === 'sky' && !isGlobeOnly) || alsoIn?.includes(view)) &&
      (layer !== 'aircraft' || HAS_PLANES),
  )
  return (
    <Rows name={text.menu.legends[view]}>
      <LayerRows filters={view === 'sky' ? [...filters, ...DETAILS] : filters} view={view} />
    </Rows>
  )
}

/** Switches each group of satellites on and off, and loads the full catalogue. */
export const SatelliteSwitches = ({ view }: { view: MainView }) => (
  <Rows name={text.menu.groups}>
    <LayerRows filters={SATELLITE_GROUPS} view={view} />
    <CatalogueSwitch />
  </Rows>
)

/** A row for each switch. Its section has the same name in view. */
const Rows = ({ name, children }: { name: string; children: ReactNode }) => (
  <fieldset className="min-w-0 p-1">
    <legend className="sr-only">{name}</legend>
    {children}
  </fieldset>
)

function LayerRows({ filters, view }: { filters: readonly Filter[]; view: MainView }) {
  const layers = useLayerStore()
  const counts = useCounts(view === 'globe')
  return filters.map(({ layer, needs = [] }) => (
    <Switch
      key={layer}
      name={text.menu.layers[layer]}
      isOn={layers[layer]}
      isDisabled={needs.some((other) => !layers[other])}
      onToggle={() => layers.toggle(layer)}
    >
      {counts[layer]}
    </Switch>
  ))
}

/** Loads every active satellite, once someone has seen how much that downloads and asks for it. */
function CatalogueSwitch() {
  const isOn = useSatelliteStore((state) => state.wantsCatalogue)
  const hasFailed = useSatelliteStore((state) => state.catalogueRetryAt !== null)
  const isLoaded = useSatelliteStore((state) => state.fetchedAt.active !== undefined)
  const count = useSatelliteStore((state) => state.satellites.size)

  let detail = text.menu.download(FULL_CATALOGUE_SIZE)
  if (isOn && hasFailed) detail = text.menu.notAvailable
  else if (isOn) detail = isLoaded ? text.menu.loaded(formatNumber(count)) : text.menu.downloading
  return (
    <Switch name={text.menu.fullCatalogue} isOn={isOn} onToggle={() => switchCatalogue(!isOn)}>
      {detail}
    </Switch>
  )
}

/**
 * How many aircraft and satellites are Overhead, or on the globe, in words, whether or not they are
 * switched on.
 */
function useCounts(isGlobe: boolean): Partial<Record<Layer, string>> {
  const place = useObserverStore((state) => state.place)
  useClockStore((state) => state.time)
  const isLive = useClockStore(({ clock }) => clock.mode === 'live')
  const tracks = useAircraftStore((state) => state.tracks)
  useSatelliteStore((state) => state.answers)
  if (!place) return {}

  // The clock's own time can be a second old. When time runs fast that is hours away, and asking where
  // satellites were then would make the tracker forget where they are now.
  const time = currentTime()

  const kinds = countSatellites(place, time, isGlobe)
  const total = Object.values(kinds).reduce((sum, count) => sum + count, 0)
  const say = (count: number) =>
    isGlobe ? text.menu.inOrbit(formatNumber(count)) : text.menu.overhead(formatNumber(count))
  const satellites = {
    satellites: say(total),
    spaceStations: say(kinds.spaceStations),
    starlink: say(kinds.starlink),
    navigation: say(kinds.navigation),
    weather: say(kinds.weather),
    otherSatellites: say(kinds.otherSatellites),
  }
  if (!isLive) return { aircraft: text.menu.liveOnly, ...satellites }
  const planes = isGlobe
    ? text.menu.inRange(formatNumber(findGlobeAircraft(tracks, place, time.getTime()).length))
    : text.menu.overhead(formatNumber(findAircraft(tracks, place, time.getTime()).length))
  return { aircraft: planes, ...satellites }
}

/** How many satellites of each group there are, in orbit or only Overhead. */
function countSatellites(place: Place, time: Date, isGlobe: boolean) {
  const counts = { spaceStations: 0, starlink: 0, navigation: 0, weather: 0, otherSatellites: 0 }
  visitSatellites(place, time, ({ kind }, offset) => {
    if (isGlobe || isAboveHorizon(offset)) counts[kind] += 1
  })
  return counts
}
