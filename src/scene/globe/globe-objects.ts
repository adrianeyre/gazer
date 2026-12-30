import { Vector3 } from 'three'
import { KM_PER_NM, distanceKm, travel } from '../../astro/great-circle.ts'
import type { Place, Position } from '../../astro/place.ts'
import { earthFixedFrom, skyToEarthFixed } from '../../astro/sky-position.ts'
import {
  estimatePlace,
  findDirection,
  type AircraftTracks,
} from '../../data/aircraft/aircraft-track.ts'
import {
  GLOBE_VIEW_RANGE_NM,
  gridSquareCentre,
  toGridSquare,
} from '../../data/aircraft/grid-square.ts'
import type { SatelliteInfo } from '../../data/satellites/satellite.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { findSatellite, visitSatellites } from '../../store/satellite-store.ts'
import { outlineSize } from '../aircraft-outlines.ts'
import { findOutline, placeAircraft, type SkyAircraft } from '../sky-aircraft.ts'
import type { SkyObject } from '../sky-object.ts'
import { markOf, type Mark } from '../sky-satellites.ts'
import { kmToGlobe, placeToGlobe, toGlobe } from './globe-space.ts'

export const GLOBE_RANGE_KM = GLOBE_VIEW_RANGE_NM * KM_PER_NM

/** Far enough that a point beside an aircraft is not lost to rounding, but still beside it. */
const AHEAD_KM = 2

/** Satellites are drawn smaller than in the Sky View, because far more of them show at once. */
const SATELLITE_SCALE = 0.65
/** Thousands of the full catalogue show at once, so anything larger would hide the Earth. */
const FAINT: Mark = { shape: 'dot', pixels: 5 }

/** How wide an average aircraft is drawn, in pixels, and next to the area that is covered. */
const AIRCRAFT_PIXELS = { least: 5, most: 30, ofArea: 0.07 }

export interface GlobeAircraft extends SkyAircraft {
  /** Where it is in the scene, and a point just in front of its nose. */
  at: Vector3
  front: Vector3
}

export interface GlobeSatellite {
  satellite: SatelliteInfo
  at: Vector3
}

/** The middle of the area that aircraft are asked for: that of the Observer's Grid Square. */
export const aircraftCentre = (observer: Position) => gridSquareCentre(toGridSquare(observer))

/** The aircraft in the area the Globe View covers, Overhead or not, the nearest first. */
export function findGlobeAircraft(
  tracks: AircraftTracks,
  observer: Place,
  time: number,
): GlobeAircraft[] {
  const centre = aircraftCentre(observer)
  return [...tracks.values()]
    .flatMap((track): GlobeAircraft[] => {
      const found = placeAircraft(track, observer, time, Infinity)
      const place = estimatePlace(track, time)
      if (!found || distanceKm(centre, place) > GLOBE_RANGE_KM) return []
      const at = placeToGlobe(place)
      const direction = findDirection(track.aircraft)
      const front =
        direction === null ? at : placeToGlobe({ ...place, ...travel(place, direction, AHEAD_KM) })
      return [{ ...found, at, front }]
    })
    .toSorted((a, b) => a.position.distanceKm - b.position.distanceKm)
}

/** How large to draw an aircraft. `areaPixels` is how wide the area they are in looks. */
export function globeAircraftPixels(aircraft: SkyAircraft, areaPixels: number): number {
  const { least, most, ofArea } = AIRCRAFT_PIXELS
  return Math.min(most, Math.max(least, areaPixels * ofArea)) * outlineSize(findOutline(aircraft))
}

/**
 * Visits every satellite whose place is known, the most important last, so that they are drawn on
 * top. `at` is where it is in the scene, and changes with the next one, so keep a copy and not it.
 */
export function visitGlobeSatellites(
  observer: Place,
  time: Date,
  visit: (satellite: SatelliteInfo, at: Vector3) => void,
) {
  const toEarthFixed = earthFixedFrom(observer)
  const at = new Vector3()
  visitSatellites(observer, time, (satellite, offset) =>
    visit(satellite, toGlobe(toEarthFixed(offset), at)),
  )
}

/** How to draw a satellite, and how large. */
export function globeMarkOf(satellite: SatelliteInfo): Mark {
  if (!satellite.isBright) return FAINT
  const { shape, pixels } = markOf(satellite)
  return { shape, pixels: pixels * SATELLITE_SCALE }
}

/** Whether something is shown on the globe at all. The stars and planets are only in the Sky View. */
export const isOnGlobe = ({ kind }: SkyObject) => kind === 'aircraft' || kind === 'satellite'

/** Where an aircraft or satellite is in the scene, or null if it is not on the globe now. */
export function locateOnGlobe(object: SkyObject, observer: Place, time: Date): Vector3 | null {
  if (object.kind === 'aircraft') {
    if (useClockStore.getState().clock.mode !== 'live') return null
    const track = useAircraftStore.getState().tracks.get(object.id)
    if (!track) return null
    const one = new Map([[object.id, track]])
    return findGlobeAircraft(one, observer, time.getTime())[0]?.at ?? null
  }
  if (object.kind !== 'satellite') return null
  const sighting = findSatellite(object.catalogueNumber, observer, time)
  return sighting && toGlobe(skyToEarthFixed(sighting.position, observer))
}

/** The edge of the area that aircraft are shown in, as points a little above the ground. */
export function findCoverageEdge(observer: Position): Vector3[] {
  const centre = aircraftCentre(observer)
  return Array.from({ length: EDGE_POINTS + 1 }, (_, index) => {
    const direction = ((index % EDGE_POINTS) / EDGE_POINTS) * 360
    return placeToGlobe({ ...travel(centre, direction, GLOBE_RANGE_KM), heightKm: EDGE_HEIGHT_KM })
  })
}
const EDGE_POINTS = 120
const EDGE_HEIGHT_KM = 5

/** How many pixels wide the area looks. */
export const coveragePixels = (unitPixels: number) => 2 * kmToGlobe(GLOBE_RANGE_KM) * unitPixels
