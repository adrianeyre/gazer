import { MathUtils } from 'three'
import { toDegrees } from '../astro/angles.ts'
import { distanceKm, travel } from '../astro/great-circle.ts'
import type { Place } from '../astro/place.ts'
import { placeToSky, type SkyDirection, type SkyPosition } from '../astro/sky-position.ts'
import { isOverhead } from '../astro/visibility.ts'
import {
  estimatePlace,
  findDirection,
  opacityAt,
  type AircraftTrack,
  type AircraftTracks,
} from '../data/aircraft/aircraft-track.ts'
import { findShape } from '../data/aircraft/aircraft-shape.ts'
import type { Aircraft } from '../data/aircraft/aircraft.ts'
import { SKY_VIEW_RANGE_KM } from '../data/aircraft/grid-square.ts'
import { DENSITIES, labelDensity } from './label-density.ts'
import type { SkyObject } from './sky-object.ts'
import { outlineSize, outlineSpanKm, type OutlineName } from './aircraft-outlines.ts'
import { text } from '../text/text.ts'

/** How far ahead to look for the way an aircraft is pointing. */
const AHEAD_KM = 0.1

/** How wide the outline of an average aircraft is, in pixels. It must still be clear on a phone. */
const NEAR = { km: 5, pixels: 46 }
const FAR = { km: 80, pixels: 28 }
/** Some phones cannot draw a point much larger than this. */
const MOST_PIXELS = 160

/** The most labels there can be, whatever the settings say. */
export const MOST_LABELS = DENSITIES.many.aircraft

export interface SkyAircraft {
  aircraft: Aircraft
  position: SkyPosition
  /** A point just in front of its nose, or null if nobody knows which way it is flying. */
  ahead: SkyDirection | null
  /** Less than 1 while it fades out. */
  opacity: number
}

/** The aircraft that are Overhead and within 100 km of the Observer's exact place, nearest first. */
export function findAircraft(tracks: AircraftTracks, observer: Place, time: number): SkyAircraft[] {
  return [...tracks.values()]
    .map((track) => placeAircraft(track, observer, time))
    .filter((found) => found !== null)
    .filter(({ position }) => isOverhead(position))
    .toSorted((a, b) => a.position.distanceKm - b.position.distanceKm)
}

/** Where an aircraft is, Overhead or not, or null if it is too far away or not heard from. */
export function placeAircraft(
  track: AircraftTrack,
  observer: Place,
  time: number,
  /** Those further than this over the ground are left out. */
  rangeKm = SKY_VIEW_RANGE_KM,
): SkyAircraft | null {
  const opacity = opacityAt(track, time)
  if (opacity === 0) return null
  const place = estimatePlace(track, time)
  if (distanceKm(observer, place) > rangeKm) return null
  const direction = findDirection(track.aircraft)
  return {
    aircraft: track.aircraft,
    position: placeToSky(place, observer),
    ahead:
      direction === null
        ? null
        : placeToSky({ ...place, ...travel(place, direction, AHEAD_KM) }, observer),
    opacity,
  }
}

export function findOutline({ aircraft, ahead }: SkyAircraft): OutlineName {
  return ahead ? findShape(aircraft) : 'unknown-direction'
}

/**
 * How large to draw an aircraft. Nearly all are drawn larger than life, or they would be specks, but
 * a near one seen zoomed in is its real size.
 */
export function outlinePixels(outline: OutlineName, km: number, degreesPerPixel: number): number {
  const nearness = MathUtils.smoothstep(FAR.km - km, 0, FAR.km - NEAR.km)
  const readable = MathUtils.lerp(FAR.pixels, NEAR.pixels, nearness) * outlineSize(outline)
  const real = toDegrees(2 * Math.atan(outlineSpanKm(outline) / 2 / km)) / degreesPerPixel
  return Math.min(MOST_PIXELS, Math.max(readable, real))
}

/** The aircraft to label, the most important first: the selected one, then others nearby. */
export function findLabelled<T extends Pick<SkyAircraft, 'aircraft' | 'position'>>(
  /** Nearest first. */
  found: readonly T[],
  selectedId: string | null,
  /** Only those nearer than this, apart from the selected one. */
  withinKm = labelDensity().aircraftWithinKm,
): T[] {
  const isSelected = ({ aircraft }: T) => aircraft.id === selectedId
  const nearby = found.filter((one) => one.position.distanceKm <= withinKm && !isSelected(one))
  return [...found.filter(isSelected), ...nearby].slice(0, labelDensity().aircraft)
}

/** What to call an aircraft: the best of what it says about itself. */
export function nameAircraft({ callsign, registration, typeCode }: Aircraft): string {
  return callsign ?? registration ?? typeCode ?? text.card.unnamedPlane
}

export const toSkyObject = (aircraft: Aircraft): SkyObject => ({
  kind: 'aircraft',
  id: aircraft.id,
  name: nameAircraft(aircraft),
})
