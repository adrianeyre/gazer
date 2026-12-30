import { shortestTurn, toDegrees, toRadians } from './angles.ts'
import type { Position } from './place.ts'

/* Distances and movement over the ground, taking the Earth as a sphere. */

export const EARTH_RADIUS_KM = 6371.0088
export const KM_PER_NM = 1.852

/** The shortest distance over the ground. */
export function distanceKm(from: Position, to: Position): number {
  const fromLatitude = toRadians(from.latitude)
  const toLatitude = toRadians(to.latitude)
  const haversine =
    Math.sin((toLatitude - fromLatitude) / 2) ** 2 +
    Math.cos(fromLatitude) *
      Math.cos(toLatitude) *
      Math.sin(toRadians(to.longitude - from.longitude) / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(haversine)))
}

/** Where a straight flight ends. `direction` is in degrees clockwise from true north. */
export function travel(from: Position, direction: number, km: number): Position {
  const latitude = toRadians(from.latitude)
  const bearing = toRadians(direction)
  const angle = km / EARTH_RADIUS_KM
  const sinEnd =
    Math.sin(latitude) * Math.cos(angle) + Math.cos(latitude) * Math.sin(angle) * Math.cos(bearing)
  const east = Math.atan2(
    Math.sin(bearing) * Math.sin(angle) * Math.cos(latitude),
    Math.cos(angle) - Math.sin(latitude) * sinEnd,
  )
  return {
    latitude: toDegrees(Math.asin(Math.min(1, Math.max(-1, sinEnd)))),
    longitude: shortestTurn(from.longitude + toDegrees(east)),
  }
}
