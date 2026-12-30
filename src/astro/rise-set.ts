import {
  Body,
  Constellation,
  DefineStar,
  MoonPhase,
  Observer,
  SearchRiseSet,
  type AstroTime,
} from 'astronomy-engine'
import type { Place } from './place.ts'
import type { Equatorial } from './sky-position.ts'
import type { BodyName } from './solar-system.ts'
import { text } from '../text/text.ts'

/** The next rise and set, or null for one that does not happen. */
export interface RiseSet {
  rise: Date | null
  set: Date | null
}

/** Long enough for the Sun to come back after a polar night. */
const BODY_LIMIT_DAYS = 400
/** A star does the same every day, a few minutes earlier. */
const STAR_LIMIT_DAYS = 1.1

/** The library needs a distance, which makes no difference here. */
const LIGHT_YEARS = 1000

/**
 * When the Sun, the Moon or a planet next rises and sets. Like published times, these are when its top
 * edge meets the horizon, and they allow for the air's bending of light, which the sky's own
 * positions ignore. The two can differ by a few minutes.
 */
export function bodyRiseSet(name: BodyName, place: Place, time: Date): RiseSet {
  return search(Body[name], place, time, BODY_LIMIT_DAYS)
}

/** When a star next rises and sets, from its J2000 position. */
export function starRiseSet(
  { rightAscension, declination }: Equatorial,
  place: Place,
  time: Date,
): RiseSet {
  DefineStar(Body.Star1, rightAscension / 15, declination, LIGHT_YEARS)
  return search(Body.Star1, place, time, STAR_LIMIT_DAYS)
}

function search(body: Body, place: Place, time: Date, limitDays: number): RiseSet {
  // The height is left out: seen from a mountain, the horizon is lower, but Gazer's is always level.
  const observer = new Observer(place.latitude, place.longitude, 0)
  const next = (direction: number) =>
    toDate(SearchRiseSet(body, observer, direction, time, limitDays))
  return { rise: next(1), set: next(-1) }
}

const toDate = (time: AstroTime | null) => time?.date ?? null

/** The four named moments are given to within about a day of them, in degrees. */
const MOMENT = 6

/** The name of the Moon's phase. */
export function moonPhaseName(time: Date): string {
  const angle = MoonPhase(time)
  const quarter = Math.round(angle / 90)
  const isMoment = Math.abs(angle - quarter * 90) <= MOMENT
  const index = isMoment ? quarter * 2 : Math.floor(angle / 90) * 2 + 1
  return text.moonPhases[index % text.moonPhases.length] ?? ''
}

/** The constellation whose part of the sky holds a J2000 position. */
export function constellationAt({ rightAscension, declination }: Equatorial): string {
  return Constellation(rightAscension / 15, declination).name
}
