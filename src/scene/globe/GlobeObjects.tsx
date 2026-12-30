import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import type { Points, Vector3 } from 'three'
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { toRadians } from '../../astro/angles.ts'
import { hasCoverage, useAircraftStore } from '../../store/aircraft-store.ts'
import { findCity, readCityId, useCityStore } from '../../store/city-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { shownLandmark, useLandmarkStore } from '../../store/landmark-store.ts'
import { isSatelliteShown, useLayerStore } from '../../store/layer-store.ts'
import { isRoundOn, useQuizStore } from '../../store/quiz-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { AircraftMarks, placeAircraftMarks } from '../AircraftMarks.tsx'
import { boxAround, overlap, type Box } from '../boxes.ts'
import { labelDensity } from '../label-density.ts'
import { placeMovingLabels } from '../MovingLabels.tsx'
import { limitCities, limitNames, limitSatellites } from '../performance-mode.ts'
import { SatelliteMarks, startSatelliteMarks } from '../SatelliteMarks.tsx'
import { vectorToScreen } from '../scene-space.ts'
import {
  findLabelled as findLabelledAircraft,
  findOutline,
  nameAircraft,
  toSkyObject,
} from '../sky-aircraft.ts'
import { findLabelled as findLabelledSatellites, mayHaveLabel } from '../sky-satellites.ts'
import { useObserverFrame } from '../useObserverFrame.ts'
import {
  coveragePixels,
  findCoverageEdge,
  findGlobeAircraft,
  globeAircraftPixels,
  globeMarkOf,
  visitGlobeSatellites,
  type GlobeSatellite,
} from './globe-objects.ts'
import { CityMarks, placeCityMarks } from './CityMarks.tsx'
import { writeCityNames } from './CityNames.tsx'
import { findShownCities, mapCities, markBoxes } from './globe-cities.ts'
import { ONLY_EARTH_FROM } from './globe-bodies.ts'
import { behindEarthFrom, kmToGlobe, pixelsPerUnit, placeToGlobe } from './globe-space.ts'
import { pixelsWide } from './land-names.ts'
import { placeLandNames } from './LandNames.tsx'
import { drawLine, ThickLine } from './ThickLine.tsx'

/** The area must look this wide, in pixels, before what is in it is labelled. */
const ROOM_FOR_LABELS = 280
/** About how far a satellite goes in a second. Aircraft are far slower. */
const FASTEST_KM = 8
/** Things that move more pixels a second than this need drawing more often than each second. */
const SMOOTH_ABOVE = 2

/** How far the Observer's name is above the middle of their marker, in pixels. */
const NAME_ABOVE = 13

/** What is picked out has a ring if it looks smaller than this, in pixels. */
const RING_BELOW = 20

/** The parts of the page that go with places on the globe, as HTML over the canvas. */
export interface GlobeOverlay {
  aircraftLabels: RefObject<HTMLDivElement | null>
  satelliteLabels: RefObject<HTMLDivElement | null>
  observer: RefObject<HTMLDivElement | null>
  edge: RefObject<HTMLDivElement | null>
  selection: RefObject<HTMLDivElement | null>
  landNames: RefObject<HTMLDivElement | null>
  cityNames: RefObject<HTMLDivElement | null>
}

/** Aircraft, satellites, the edge of the area that has aircraft, and where the Observer is. */
export function GlobeObjects({ overlay }: { overlay: GlobeOverlay }) {
  const { camera, size, viewport, invalidate } = useThree()
  const aircraftPoints = useRef<Points>(null)
  const satellitePoints = useRef<Points>(null)
  const cityPoints = useRef<Points>(null)
  const edgeLine = useRef<LineSegments2>(null)

  const cityList = useCityStore((state) => state.list)
  const cityMap = useMemo(() => cityList && mapCities(cityList), [cityList])

  useEffect(() => {
    const redraw = () => invalidate()
    const stores = [
      useAircraftStore,
      useSatelliteStore,
      useSelectionStore,
      useLayerStore,
      useLandmarkStore,
      useQuizStore,
      useCityStore,
    ]
    const stops = stores.map((store) => store.subscribe(redraw))
    return () => stops.forEach((stop) => stop())
  }, [invalidate])

  useObserverFrame(({ place, time }) => {
    if (!aircraftPoints.current || !satellitePoints.current || !edgeLine.current) return
    const { clock } = useClockStore.getState()
    const layers = useLayerStore.getState()
    const { selected } = useSelectionStore.getState()
    const aircraftStore = useAircraftStore.getState()
    const areAircraftOn = clock.mode === 'live' && layers.aircraft
    const { altitude } = useGlobeStore.getState().look
    const isFar = altitude > ONLY_EARTH_FROM
    const unitPixels = pixelsPerUnit(altitude, size)
    const areaPixels = coveragePixels(unitPixels)

    const isBehindEarth = behindEarthFrom(camera.position)
    const isInFront = ({ at }: { at: Vector3 }) => !isBehindEarth(at)
    const toView = (at: Vector3) => (isInFront({ at }) ? vectorToScreen(at, camera, size) : null)

    const aircraft = (
      place && areAircraftOn ? findGlobeAircraft(aircraftStore.tracks, place, time.getTime()) : []
    )
      .filter(isInFront)
      .filter(
        ({ aircraft: { id } }) => !isFar || (selected?.kind === 'aircraft' && selected.id === id),
      )
      .map((one) => ({
        ...one,
        outline: findOutline(one),
        pixels: globeAircraftPixels(one, areaPixels),
      }))
    placeAircraftMarks(aircraftPoints.current, aircraft, { size, viewport })

    const selectedNumber = selected?.kind === 'satellite' ? selected.catalogueNumber : null
    const isDrawn = limitSatellites(selectedNumber)
    const marks = startSatelliteMarks(satellitePoints.current, { viewport })
    /** Only those that may have a label, because there can be thousands. */
    const satellites: GlobeSatellite[] = []
    let hasSatellites = false
    if (place && layers.satellites) {
      visitGlobeSatellites(place, time, (satellite, at) => {
        if (!isSatelliteShown(satellite, layers) || isBehindEarth(at)) return
        if (!isDrawn(satellite)) return
        if (isFar && satellite.catalogueNumber !== selectedNumber) return
        hasSatellites = true
        // Whether the Observer could see it says nothing about how it looks from space.
        marks.add(at, globeMarkOf(satellite), false)
        if (mayHaveLabel(satellite) || satellite.catalogueNumber === selectedNumber) {
          satellites.push({ satellite, at: at.clone() })
        }
      })
    }
    marks.finish()

    // No aircraft where nobody has looked for them would be mistaken for an empty sky.
    const isCovered =
      place !== null && areAircraftOn && hasCoverage(aircraftStore, 'globe', Date.now())
    const edge = isCovered ? findCoverageEdge(place) : []
    drawLine(edgeLine.current, edge)

    const taken: Box[] = []
    const observerAt = place && !isFar && toView(placeToGlobe({ ...place, heightKm: 0 }))
    taken.push(...moveTo(overlay.observer.current, observerAt || null))
    const name = overlay.observer.current?.querySelector<HTMLElement>('[data-name]')
    if (observerAt && name) {
      const [across, up] = [name.offsetWidth / 2, name.offsetHeight / 2]
      taken.push(boxAround(observerAt.x, observerAt.y - NAME_ABOVE - up, across, up))
    }
    const aroundObserver = [...taken]
    // The top of the edge is best for its label, then the other sides.
    const sides = [0, 0.5, 0.25, 0.75].map((part) => edge[Math.round(part * (edge.length - 1))])
    const edgeAt =
      areaPixels < ROOM_FOR_LABELS
        ? null
        : sides.map((at) => (at ? toView(at) : null)).find((at) => at !== null)
    taken.push(...moveTo(overlay.edge.current, edgeAt ?? null))

    const isChosen = (id: string | number) =>
      selected?.kind === 'aircraft'
        ? selected.id === id
        : selected?.kind === 'satellite' && selected.catalogueNumber === id
    const chosen =
      aircraft.find((one) => isChosen(one.aircraft.id)) ??
      satellites.find((one) => isChosen(one.satellite.catalogueNumber))
    const { map, ...landmarks } = useLandmarkStore.getState()
    const { picked } = landmarks
    const shownId = shownLandmark(landmarks)
    const land = shownId === null ? undefined : map?.shapes.get(shownId)
    const city = findCity(shownId)
    // A tiny Country is lit, but nobody would see that without a ring round it.
    const isTiny = land && pixelsWide(land, unitPixels * toRadians(1)) < RING_BELOW
    const middle = city ?? (isTiny ? land.label : null)
    const landAt = middle && placeToGlobe({ ...middle, heightKm: 0 })
    const marked = chosen?.at ?? landAt
    moveTo(overlay.selection.current, marked && toView(marked))

    // Any name could give an answer away.
    const isInRound = isRoundOn(useQuizStore.getState())
    const areNamesOn = layers.labels && !isInRound
    if (overlay.satelliteLabels.current) {
      const wanted = areNamesOn ? findLabelledSatellites(satellites, selectedNumber) : []
      const labels = wanted.map(({ satellite, at }) => ({
        object: { kind: 'satellite' as const, catalogueNumber: satellite.catalogueNumber },
        name: satellite.name,
        at,
        opacity: 1,
        clearance: globeMarkOf(satellite).pixels / 2,
      }))
      taken.push(...placeMovingLabels(overlay.satelliteLabels.current, labels, camera, size, taken))
    }
    if (overlay.aircraftLabels.current) {
      const id = selected?.kind === 'aircraft' ? selected.id : null
      const roomy =
        areaPixels < ROOM_FOR_LABELS ? aircraft.filter((one) => one.aircraft.id === id) : aircraft
      const wanted = areNamesOn ? findLabelledAircraft(roomy, id, Infinity) : []
      const labels = wanted.map((one) => ({
        object: toSkyObject(one.aircraft),
        name: nameAircraft(one.aircraft),
        at: one.at,
        opacity: one.opacity,
        clearance: one.pixels / 2,
      }))
      taken.push(...placeMovingLabels(overlay.aircraftLabels.current, labels, camera, size, taken))
    }

    const chosenCity = picked === null ? null : readCityId(picked)
    const cities =
      cityMap && layers.cities && !isInRound
        ? findShownCities(cityMap, {
            altitude,
            camera,
            size,
            taken: aroundObserver,
            most: limitCities(size),
            chosen: chosenCity,
          })
        : []
    // The names of Countries make way for Capitals, and other Cities make way for those names.
    const isFirst = ({ city: { id, isCapital } }: (typeof cities)[number]) =>
      isCapital || id === chosenCity
    if (overlay.landNames.current) {
      const isOn = areNamesOn && layers.countryNames
      const clear = [...taken, ...markBoxes(cities.filter(isFirst))]
      taken.push(...placeLandNames(overlay.landNames.current, map, isOn, camera, size, clear))
    }
    if (cityPoints.current && overlay.cityNames.current) {
      const shown = cities.filter(
        (one) =>
          isFirst(one) ||
          markBoxes([one]).every((mark) => !taken.some((box) => overlap(box, mark))),
      )
      placeCityMarks(cityPoints.current, shown, { viewport })
      const most = areNamesOn ? limitNames(labelDensity().cities) : 0
      writeCityNames(overlay.cityNames.current, shown, most, size, taken, picked)
    }

    // From far away nothing moves fast enough to need more than the clock's own ticks.
    const isRunning = clock.mode === 'live' || clock.speed !== 0
    const isQuick = unitPixels * kmToGlobe(FASTEST_KM) > SMOOTH_ABOVE
    if (isRunning && isQuick && (aircraft.length > 0 || hasSatellites)) invalidate()
  })

  return (
    <>
      <CityMarks points={cityPoints} />
      <ThickLine line={edgeLine} colour="#ffb833" width={2} />
      {/* The Earth hides these all at once or not at all, or it would cut them in half. */}
      <SatelliteMarks points={satellitePoints} depthTest={false} />
      <AircraftMarks points={aircraftPoints} depthTest={false} />
    </>
  )
}

/** This changes the page directly, like `placeMovingLabels`. Gives back the part that is covered. */
function moveTo(element: HTMLElement | null, at: { x: number; y: number } | null): Box[] {
  if (!element) return []
  element.style.visibility = at ? 'visible' : 'hidden'
  if (!at) return []
  element.style.transform = `translate(-50%, -50%) translate(${at.x}px, ${at.y}px)`
  return [boxAround(at.x, at.y, element.offsetWidth / 2, element.offsetHeight / 2)]
}
