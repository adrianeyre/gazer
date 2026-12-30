import { useEffect, useMemo, useRef } from 'react'
import { SOLAR_BODIES } from '../../astro/orbits.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { cityLandmark } from '../../store/city-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLandmarkListStore } from '../../store/landmark-list-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { isRoundOn, useQuizStore } from '../../store/quiz-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { openObject } from '../open-object.ts'
import { ON_SKY } from '../../ui/readable.ts'
import type { OnPick, OnPoint } from '../DragArea.tsx'
import { findNamed } from '../labelled-objects.ts'
import { MovingLabelLayer } from '../MovingLabels.tsx'
import { REACH } from '../pick.ts'
import { MOST_LABELS as MOST_AIRCRAFT_LABELS } from '../sky-aircraft.ts'
import { MOST_LABELS as MOST_SATELLITE_LABELS } from '../sky-satellites.ts'
import { observerNow } from '../useObserverFrame.ts'
import { Earth } from './Earth.tsx'
import { chooseTapped } from './choose-tapped.ts'
import { shownCities } from './CityMarks.tsx'
import { CityNameLayer } from './CityNames.tsx'
import { findCityUnder } from './globe-cities.ts'
import { findGlobeAircraft, visitGlobeSatellites, type GlobeSatellite } from './globe-objects.ts'
import { findNearOnGlobe } from './globe-pick.ts'
import { GlobeArea } from './GlobeArea.tsx'
import { Borders } from './Borders.tsx'
import { findGlobeBodies, ONLY_EARTH_FROM } from './globe-bodies.ts'
import { GlobeBodies } from './GlobeBodies.tsx'
import { GlobeMover } from './GlobeMover.tsx'
import { GlobeObjects } from './GlobeObjects.tsx'
import { GlobeTrail } from './GlobeTrail.tsx'
import { findLandmark, findNameUnder } from './land-pick.ts'
import { LandmarkMover } from './LandmarkMover.tsx'
import { LandNameLayer } from './LandNames.tsx'
import { pointInQuiz, tapInQuiz } from './quiz-tap.ts'
import { useNearCities } from './useNearCities.ts'
import { useEarthMaps } from './useEarthMaps.ts'
import { text } from '../../text/text.ts'
import { SceneCanvas } from '../SceneCanvas.tsx'

/** The Earth from space, with the Observer, aircraft near them and satellites. */
export function GlobeView() {
  const maps = useEarthMaps()
  const haveBordersFailed = useLandmarkStore((state) => state.hasFailed)
  const loadBorders = useLandmarkStore((state) => state.load)
  useEffect(() => void loadBorders(), [loadBorders])
  const haveCitiesFailed = useNearCities()
  const problem =
    (maps.hasFailed && text.globe.mapFailed) ||
    (haveBordersFailed && text.globe.bordersFailed) ||
    (haveCitiesFailed && text.globe.citiesFailed)
  const placeName = useObserverStore((state) => state.place?.name)
  const isInRound = useQuizStore(isRoundOn)
  const areLabelsOn = useLayerStore((state) => state.labels) && !isInRound
  const aircraftLabels = useRef<HTMLDivElement>(null)
  const satelliteLabels = useRef<HTMLDivElement>(null)
  const bodyLabels = useRef<HTMLDivElement>(null)
  const observer = useRef<HTMLDivElement>(null)
  const edge = useRef<HTMLDivElement>(null)
  const selection = useRef<HTMLDivElement>(null)
  const landNames = useRef<HTMLDivElement>(null)
  const cityNames = useRef<HTMLDivElement>(null)
  const overlay = useMemo(
    () => ({ aircraftLabels, satelliteLabels, observer, edge, selection, landNames, cityNames }),
    [],
  )

  return (
    <main className="fade-if-still h-full bg-black">
      <h1 className="sr-only">{text.headline}</h1>
      <GlobeArea onPick={pickOnGlobe} onPoint={pointOnGlobe}>
        {/* Draws only when something changes, like the Sky View. */}
        <SceneCanvas>
          {/* The red theme's tint needs something solid behind it, or space turns bright red. */}
          <color attach="background" args={['#000000']} />
          <GlobeMover />
          <LandmarkMover />
          <Earth maps={maps} />
          <Borders />
          <GlobeBodies labels={bodyLabels} />
          <GlobeTrail />
          <GlobeObjects overlay={overlay} />
        </SceneCanvas>
        <div className="red-tint pointer-events-none absolute inset-0" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden [&>*]:absolute [&>*]:top-0 [&>*]:left-0"
        >
          <div ref={observer} style={{ visibility: 'hidden' }}>
            <div className="size-3.5 rounded-full border-2 border-night bg-white outline-2 outline-white" />
            {areLabelsOn && (
              <div
                data-name
                className={`absolute bottom-full left-1/2 mb-1.5 max-w-40 -translate-x-1/2 truncate rounded px-1.5 text-xs ${ON_SKY}`}
              >
                {placeName}
              </div>
            )}
          </div>
          <div
            ref={edge}
            style={{ visibility: 'hidden' }}
            className={`rounded px-1.5 text-xs whitespace-nowrap ${ON_SKY}`}
          >
            {text.globe.ring}
          </div>
          <div
            ref={selection}
            style={{ visibility: 'hidden' }}
            className="size-12 rounded-full border-2 border-dashed border-white outline-1 outline-night"
          />
        </div>
        <CityNameLayer layer={cityNames} />
        <LandNameLayer layer={landNames} />
        <MovingLabelLayer layer={bodyLabels} most={SOLAR_BODIES.length} />
        <MovingLabelLayer layer={aircraftLabels} most={MOST_AIRCRAFT_LABELS} />
        <MovingLabelLayer layer={satelliteLabels} most={MOST_SATELLITE_LABELS} />
      </GlobeArea>
      <output
        className={
          problem
            ? `pointer-events-none absolute top-1/3 left-1/2 w-max max-w-[min(24rem,100vw-2rem)] -translate-x-1/2 rounded-2xl border border-white/20 px-4 py-2 text-sm ${ON_SKY}`
            : 'sr-only'
        }
      >
        {problem}
      </output>
    </main>
  )
}

const pickOnGlobe: OnPick = (area, tap, reach = REACH) => {
  if (tapInQuiz(area, tap)) return
  const tapped = chooseTapped(
    {
      marks: findMarks(area, tap, reach),
      labels: findNamed(area, tap),
      findName: () => findNameUnder(area, tap),
      findCity: () => findCityAt(tap, reach),
      findGround: () => findOnGround(area, tap, reach),
    },
    reach,
  )
  if (!tapped) return
  // Whoever goes on to something else does not want the list back once its card closes.
  useLandmarkListStore.getState().forget()
  if ('object' in tapped) openObject(tapped.object)
  else useLandmarkStore.getState().pick(tapped.landmark)
}

/** Lights up the Landmark under the mouse. */
const pointOnGlobe: OnPoint = (area, at) => {
  if (pointInQuiz(area, at)) return
  const landmark =
    at && (findNameUnder(area, at) ?? findCityAt(at) ?? findOnGround(area, at, REACH))
  useLandmarkStore.getState().point(landmark)
}

/** The City whose mark is there. The keyboard only ever means the middle, so it reaches further. */
function findCityAt(at: { x: number; y: number }, reach = 0): string | null {
  const city = findCityUnder(shownCities(), at, reach > REACH ? REACH : 0)
  return city && cityLandmark(city)
}

const sizeOf = ({ clientWidth, clientHeight }: HTMLElement) => ({
  width: clientWidth,
  height: clientHeight,
})

function findOnGround(area: HTMLElement, at: { x: number; y: number }, reach: number) {
  const { map } = useLandmarkStore.getState()
  const { look } = useGlobeStore.getState()
  // From so far away, the Earth is one of the planets.
  if (!map || look.altitude > ONLY_EARTH_FROM) return null
  return findLandmark(map, at, look, sizeOf(area), reach)
}

/** The planes, satellites and bodies within reach. */
function findMarks(area: HTMLElement, tap: { x: number; y: number }, reach: number) {
  const { place, time } = observerNow()
  const isLive = useClockStore.getState().clock.mode === 'live'
  const { tracks } = useAircraftStore.getState()
  const satellites: GlobeSatellite[] = []
  if (place) {
    visitGlobeSatellites(place, time, (satellite, at) =>
      satellites.push({ satellite, at: at.clone() }),
    )
  }
  return findNearOnGlobe(
    tap,
    {
      look: useGlobeStore.getState().look,
      size: sizeOf(area),
      layers: useLayerStore.getState(),
      aircraft: isLive && place ? findGlobeAircraft(tracks, place, time.getTime()) : [],
      satellites,
      bodies: findGlobeBodies(time),
    },
    reach,
  )
}
