import type { Place } from '../../astro/place.ts'
import { readSighting } from './fleet.ts'
import { sightSatellites, type ListedSatellite, type OrbitSummary } from './satellite.ts'
import { readBetween } from './sightings.ts'

/** An orbit much like that of the ISS. */
export const LOW_ORBIT: OrbitSummary = {
  tiltDegrees: 51.6,
  periodMinutes: 92.9,
  lowestKm: 413,
  highestKm: 422,
  launchYear: 1998,
}

/** Everything about each satellite at one time, straight from what the worker works out. */
export function sightAll(satellites: readonly ListedSatellite[], place: Place, time: Date) {
  const numbers = sightSatellites(satellites, place, time)
  const reader = readBetween({ start: numbers, end: numbers, seconds: 1, amount: 0 })
  return satellites.flatMap(({ catalogueNumber }, index) => {
    const sighting = readSighting(reader, index, place)
    return sighting ? [{ catalogueNumber, ...sighting }] : []
  })
}
