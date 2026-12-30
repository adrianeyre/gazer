import { eciToGeodetic, gstime, propagate } from 'satellite.js'
import { shortestTurn, toDegrees } from '../../astro/angles.ts'
import type { Position } from '../../astro/place.ts'
import type { Vector } from '../../astro/sky-position.ts'
import { isUsableAt } from './data-age.ts'
import type { ListedSatellite } from './satellite.ts'

const MINUTE_MS = 60_000

/** How many orbits a trail covers, half before its middle and half after. */
export const TRAIL_ORBITS = 3
/** The most a satellite moves around the Earth between two points of its trail, in degrees. */
const STEP_DEGREES = 2
/** High up a satellite is slow, but the Earth still turns below it. */
const LEAST_STEPS_PER_ORBIT = 90

export interface TrailPoint {
  time: number
  /** Kilometres from the centre of the Earth, on axes that do not turn with it. */
  orbit: Vector
  /** The place on the Earth straight below. */
  ground: Position
}

/** The path of one satellite around a time. */
export interface Trail {
  catalogueNumber: number
  /** The time in the middle. */
  middle: number
  /** How long one orbit takes, or 0 if there is no path to show. */
  periodMs: number
  /** In order of time. */
  points: TrailPoint[]
}

/**
 * Works out the path of a satellite for one and a half orbits each side of a time. There are no
 * points if its data is too far from that time.
 */
export function traceTrail(
  satellite: ListedSatellite | undefined,
  catalogueNumber: number,
  middle: number,
): Trail {
  const none = { catalogueNumber, middle, periodMs: 0, points: [] }
  if (!satellite || !isUsableAt(satellite.fetchedAt, middle)) return none
  const { orbit } = satellite
  // The mean motion is in radians a minute.
  const periodMs = ((2 * Math.PI) / orbit.no) * MINUTE_MS
  if (!Number.isFinite(periodMs) || periodMs <= 0) return none

  const longestStep = periodMs / LEAST_STEPS_PER_ORBIT
  const end = middle + (TRAIL_ORBITS / 2) * periodMs
  const points: TrailPoint[] = []
  let time = middle - (TRAIL_ORBITS / 2) * periodMs
  while (time <= end) {
    const date = new Date(time)
    const found = propagate(orbit, date)
    if (found && Number.isFinite(found.position.x)) {
      const { position, velocity } = found
      const { latitude, longitude } = eciToGeodetic(position, gstime(date))
      points.push({
        time,
        orbit: position,
        ground: { latitude: toDegrees(latitude), longitude: shortestTurn(toDegrees(longitude)) },
      })
      const degreesPerSecond = toDegrees(
        Math.hypot(velocity.x, velocity.y, velocity.z) /
          Math.hypot(position.x, position.y, position.z),
      )
      time += Math.min(longestStep, (STEP_DEGREES / degreesPerSecond) * 1000)
    } else {
      // It has come down. Going on could join the ends of a gap with a straight line.
      if (points.length > 0) break
      time += longestStep
    }
  }
  return { catalogueNumber, middle, periodMs, points }
}
