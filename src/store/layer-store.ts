import { create } from 'zustand'
import type { SkyObject } from '../scene/sky-object.ts'
import type { SatelliteInfo } from '../data/satellites/satellite.ts'
import type { LandmarkId } from '../data/landmarks/landmarks.ts'
import { readCityId } from './city-store.ts'
import { withStorage } from './device-storage.ts'
import { useSatelliteStore } from './satellite-store.ts'

const STORAGE_KEY = 'gazer:layers'

/** At first. The Sun and the Moon cannot be switched off. */
const DEFAULTS = {
  aircraft: true,
  /** Off, this hides every satellite, whatever the groups below say. */
  satellites: true,
  spaceStations: true,
  starlink: true,
  navigation: true,
  weather: true,
  otherSatellites: true,
  planets: true,
  stars: true,
  /** Off, this hides the lines and the names, whatever the two below say. */
  constellations: true,
  constellationLines: true,
  constellationNames: true,
  starNames: true,
  /** On the globe, the borders between Countries and Territories. */
  borders: true,
  /** On the globe, the names of continents, Countries and Territories. */
  countryNames: true,
  /** On the globe, marks for Cities, and their names. */
  cities: true,
  /** The name beside any Sky Object or Landmark. The compass points always show. */
  labels: true,
  /** The azimuth and elevation grid. */
  grid: false,
}

/** What can be switched on and off in the sky. */
export type Layer = keyof typeof DEFAULTS
export type Layers = Readonly<Record<Layer, boolean>>

interface LayerStore extends Layers {
  toggle: (layer: Layer) => void
  /** Puts every choice back to how it was at first. */
  reset: () => void
  /** Switches on whatever hides this kind of Sky Object. */
  reveal: (object: SkyObject) => void
  /** Switches on whatever hides this Landmark on the globe. */
  revealLandmark: (landmark: LandmarkId) => void
}

// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- these are the keys just above
const LAYERS = Object.keys(DEFAULTS) as Layer[]

/** The choices are remembered on this device. */
export const useLayerStore = create<LayerStore>()((set, get) => {
  function change(changes: Partial<Layers>) {
    set(changes)
    const now = get()
    const chosen = Object.fromEntries(LAYERS.map((layer) => [layer, now[layer]]))
    withStorage((storage) => storage.setItem(STORAGE_KEY, JSON.stringify(chosen)))
  }

  return {
    ...recallLayers(),
    toggle: (layer) => change({ [layer]: !get()[layer] }),
    reset: () => change(DEFAULTS),
    reveal: (object) => {
      if (isShown(object, get())) return
      if (object.kind === 'aircraft') change({ aircraft: true })
      else if (object.kind === 'satellite') {
        const satellite = findInfo(object.catalogueNumber)
        change({ satellites: true, ...(satellite && { [satellite.kind]: true }) })
      } else if (object.kind === 'body') change({ planets: true })
      else if (object.kind === 'star') change({ stars: true })
      else change({ constellations: true, constellationLines: true })
    },
    revealLandmark: (landmark) => {
      if (readCityId(landmark) !== null && !get().cities) change({ cities: true })
    },
  }
})

/** Whether the names of stars, or of constellations, are written on the sky. */
export const areNamesOn = (layers: Layers) => ({
  star: layers.labels && layers.stars && layers.starNames,
  constellation: layers.labels && layers.constellations && layers.constellationNames,
})

/** Whether the filters let this satellite show. */
export const isSatelliteShown = ({ kind }: Pick<SatelliteInfo, 'kind'>, layers: Layers) =>
  layers.satellites && layers[kind]

const findInfo = (catalogueNumber: number) =>
  useSatelliteStore.getState().satellites.get(catalogueNumber)

/** Whether the filters let this Sky Object show. */
export function isShown(object: SkyObject, layers: Layers): boolean {
  switch (object.kind) {
    case 'aircraft':
      return layers.aircraft
    case 'satellite': {
      const satellite = findInfo(object.catalogueNumber)
      return satellite ? isSatelliteShown(satellite, layers) : layers.satellites
    }
    case 'body':
      return object.name === 'Sun' || object.name === 'Moon' || layers.planets
    case 'earth':
      return true
    case 'star':
      return layers.stars
    default:
      return (
        layers.constellations && (layers.constellationLines || areNamesOn(layers).constellation)
      )
  }
}

/** Reads the remembered choices. Anything missing or unusable is as it was at first. */
export function recallLayers(): Layers {
  const text = withStorage((storage) => storage.getItem(STORAGE_KEY))
  let kept: unknown = null
  try {
    kept = JSON.parse(text ?? 'null')
  } catch {
    // Not something this wrote.
  }
  const choices = new Map(Object.entries(kept ?? {}))
  const layers = { ...DEFAULTS }
  for (const layer of LAYERS) {
    const choice: unknown = choices.get(layer)
    if (typeof choice === 'boolean') layers[layer] = choice
  }
  return layers
}
