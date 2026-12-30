import { gstime } from 'satellite.js'
import { Body, Equator, Illumination, KM_PER_AU, Observer } from 'astronomy-engine'
import { shortestTurn, toDegrees } from './angles.ts'
import type { Place, Position } from './place.ts'
import { equatorialToSky, type SkyPosition } from './sky-position.ts'

/** The Sun, the Moon and every planet but the Earth, which is not in its own sky. */
export const BODIES = [
  'Sun',
  'Moon',
  'Mercury',
  'Venus',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
] as const
export type BodyName = (typeof BODIES)[number]

/** Finds the middle of the Sun, the Moon or a planet, as seen from the Observer's own place. */
export function bodyToSky(name: BodyName, place: Place, time: Date): SkyPosition {
  const observer = new Observer(place.latitude, place.longitude, place.heightKm * 1000)
  // For the equator of the date, and where its light appears to come from.
  const { ra, dec, dist } = Equator(Body[name], time, observer, true, true)
  return {
    ...equatorialToSky({ rightAscension: ra * 15, declination: dec }, place, time),
    distanceKm: dist * KM_PER_AU,
  }
}

/** How bright it looks from the Earth. A lower magnitude is brighter. */
export function bodyMagnitude(name: BodyName, time: Date): number {
  return Illumination(Body[name], time).mag
}

/** How much of the Moon's face is lit, seen from the middle of the Earth: 0 when new, 1 when full. */
export const moonLitFractionFromEarth = (time: Date): number =>
  Illumination(Body.Moon, time).phase_fraction

/** Any point will do, because the Sun is too far away for it to matter. */
const ANYWHERE = new Observer(0, 0, 0)

/** Where on the Earth the Sun is straight overhead. */
export function sunOverheadAt(time: Date): Position {
  const { ra, dec } = Equator(Body.Sun, time, ANYWHERE, true, true)
  return { latitude: dec, longitude: shortestTurn(ra * 15 - toDegrees(gstime(time))) }
}
