import { jday, propagate, shadowFraction, sunPos, type SatRec } from 'satellite.js'
import { toRadians } from '../../astro/angles.ts'
import type { Place } from '../../astro/place.ts'
import { EQUATOR_RADIUS_KM, satelliteToSky, type SkyDirection } from '../../astro/sky-position.ts'
import { bodyToSky } from '../../astro/solar-system.ts'
import { isDarkForSatellites, isOverhead } from '../../astro/visibility.ts'
import { USABLE_FOR_MS } from './data-age.ts'
import { SUNLIT_BELOW, type ListedSatellite } from './satellite.ts'

const SECOND_MS = 1000
const MINUTE_MS = 60 * SECOND_MS
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

/** How far ahead Visible Passes are found (PRD 4.2). */
export const PASSES_FOR_MS = 7 * DAY_MS

/** A pass must get at least this high while the satellite can be seen, in degrees (PRD 6.4). */
const LOWEST_PEAK = 10

/** Even the lowest satellite takes longer than this to rise to 10 degrees and set again. */
const SHORTEST_STEP_BELOW_HORIZON_MS = MINUTE_MS
/** Short enough to notice a satellite that is in the sunlight for only part of its crossing. */
const STEP_OVERHEAD_MS = 10 * SECOND_MS
const SUN_STEP_MS = 10 * MINUTE_MS
/** How closely each time is found. */
const PRECISION_MS = 100

export interface PassMoment extends SkyDirection {
  time: number
}

/** One Visible Pass. It covers only the part of the crossing when the satellite should be Visible. */
export interface VisiblePass {
  catalogueNumber: number
  start: PassMoment
  /** When it is highest while it can be seen. */
  peak: PassMoment
  end: PassMoment
  /** Whether it ends early, because the satellite goes into the Earth's shadow. */
  endsInShadow: boolean
}

/** Every Visible Pass of one satellite in a span of time, the soonest first. */
export interface Prediction {
  catalogueNumber: number
  from: number
  /** Sooner than 7 days if the satellite's data cannot be used for that long. */
  until: number
  passes: VisiblePass[]
}

interface Span {
  start: number
  end: number
}

/**
 * Makes something that finds Visible Passes. It remembers when it is dark, because that takes a while
 * to work out and is the same for every satellite.
 */
export function createPassFinder() {
  let known: { place: Place; from: number; nights: Span[] } | null = null

  function nightsFor(place: Place, from: number): Span[] {
    if (!known || known.from !== from || !isSamePlace(known.place, place)) {
      known = { place, from, nights: findNights(place, from - DAY_MS, from + PASSES_FOR_MS) }
    }
    return known.nights
  }

  /** Finds the Visible Passes that end after `from` and start in the 7 days after it. */
  return (
    satellite: ListedSatellite | undefined,
    catalogueNumber: number,
    place: Place,
    from: number,
  ): Prediction => {
    const none = { catalogueNumber, from, until: from, passes: [] }
    if (!satellite) return none
    const { fetchedAt, isBright } = satellite
    if (from < fetchedAt - USABLE_FOR_MS) return none
    const until = Math.max(from, Math.min(from + PASSES_FOR_MS, fetchedAt + USABLE_FOR_MS))
    // Only space stations and the Bright List are ever Visible.
    if (!isBright) return { ...none, until }

    const passes = nightsFor(place, from)
      .map(({ start, end }) => ({ start, end: Math.min(end, until) }))
      .filter(({ start, end }) => end > from && end > start)
      .flatMap((night) => findInNight(satellite, place, night))
      .filter(({ end }) => end.time > from)
    return { catalogueNumber, from, until, passes }
  }
}

const isSamePlace = (a: Place, b: Place) =>
  a.latitude === b.latitude && a.longitude === b.longitude && a.heightKm === b.heightKm

/** When the Sun is far enough below the horizon. In summer there may be no such time. */
function findNights(place: Place, from: number, to: number): Span[] {
  const isDark = (time: number) =>
    isDarkForSatellites(bodyToSky('Sun', place, new Date(time)).elevation)
  return findSpans(isDark, { start: from, end: to }, () => SUN_STEP_MS)
}

function findInNight(satellite: ListedSatellite, place: Place, night: Span): VisiblePass[] {
  const { catalogueNumber, orbit } = satellite
  const soonestRise = createRiseEstimate(orbit)

  function look(time: number) {
    const date = new Date(time)
    const found = propagate(orbit, date)
    if (!found) return null
    const { position } = found
    const { azimuth, elevation, distanceKm } = satelliteToSky(position, place, date)
    const isLit = () => shadowFraction(sunPos(jday(date)).rsun, position) < SUNLIT_BELOW
    const upKm = distanceKm * Math.sin(toRadians(elevation))
    const stepBelowHorizon = () => soonestRise(upKm, Math.hypot(position.x, position.y, position.z))
    return { moment: { time, azimuth, elevation }, isLit, stepBelowHorizon }
  }
  let last: { time: number; found: ReturnType<typeof look> } | null = null
  /** The step after a time depends on the same answer, so keep the last one. */
  function lookOnce(time: number) {
    if (last?.time !== time) last = { time, found: look(time) }
    return last.found
  }
  const at = (time: number): PassMoment => lookOnce(time)?.moment ?? { time, ...NOWHERE }
  const isUp = (time: number) => isOverhead(at(time))
  const isVisible = (time: number) => isUp(time) && lookOnce(time)?.isLit() === true

  const stepAfter = (time: number) =>
    isUp(time)
      ? STEP_OVERHEAD_MS
      : (lookOnce(time)?.stepBelowHorizon() ?? SHORTEST_STEP_BELOW_HORIZON_MS)

  return findSpans(isVisible, night, stepAfter).flatMap((span) => {
    const peak = at(findHighest((time) => at(time).elevation, span))
    if (peak.elevation < LOWEST_PEAK) return []
    // It is still up just after the end, and the night has not ended, so only the shadow is left.
    const after = span.end + SECOND_MS
    const endsInShadow = after < night.end && isUp(after)
    return [{ catalogueNumber, start: at(span.start), peak, end: at(span.end), endsInShadow }]
  })
}

/** What the Earth's mass does to an orbit, in cubic kilometres per square second. */
const EARTH_GRAVITY = 398_600.4418
/** For the Earth not being quite round, and an orbit not quite an ellipse, in radians. */
const SPARE_ANGLE = toRadians(3)
/** The Earth turns below the orbit, in radians a second. */
const EARTH_TURN = 7.3e-5

/**
 * Makes something that says how long a satellite below the horizon must take to rise, at the very
 * least. Most of an orbit can then be skipped. It takes how far the satellite is above the Observer's
 * level, which is negative, and how far from the centre of the Earth.
 */
function createRiseEstimate({ no, ecco }: SatRec) {
  const turnsPerSecond = no / 60 // In radians.
  const middleKm = Math.cbrt(EARTH_GRAVITY / turnsPerSecond ** 2)
  // It is fastest at its lowest, and can be seen from furthest away at its highest.
  const fastest = (turnsPerSecond * (1 + ecco) ** 2) / (1 - ecco ** 2) ** 1.5 + EARTH_TURN
  const furthestSeen = Math.acos(Math.min(1, EQUATOR_RADIUS_KM / (middleKm * (1 + ecco))))
  return (upKm: number, fromCentreKm: number): number => {
    const cosine = (EQUATOR_RADIUS_KM + upKm) / fromCentreKm
    const away = Math.acos(Math.min(1, Math.max(-1, cosine)))
    const seconds = (away - furthestSeen - SPARE_ANGLE) / fastest
    return Math.max(SHORTEST_STEP_BELOW_HORIZON_MS, seconds * SECOND_MS)
  }
}

/** For a time when the orbit gives no answer. */
const NOWHERE = { azimuth: 0, elevation: -90 }

/** Finds when something is true, by looking every so often and then closing in on each change. */
function findSpans(
  isTrue: (time: number) => boolean,
  { start, end }: Span,
  stepAfter: (time: number) => number,
): Span[] {
  const spans: Span[] = []
  let before = start
  let since = isTrue(start) ? start : null
  while (before < end) {
    const time = Math.min(end, before + stepAfter(before))
    const isNow = isTrue(time)
    if (isNow !== (since !== null)) {
      const change = findChange(isTrue, before, time)
      if (since !== null) spans.push({ start: since, end: change })
      since = isNow ? change : null
    }
    before = time
  }
  if (since !== null) spans.push({ start: since, end })
  return spans
}

/** Closes in on the moment between two times when the answer changes. */
function findChange(isTrue: (time: number) => boolean, before: number, after: number): number {
  const first = isTrue(before)
  let [low, high] = [before, after]
  while (high - low > PRECISION_MS) {
    const middle = (low + high) / 2
    if (isTrue(middle) === first) low = middle
    else high = middle
  }
  // On the side where it is true.
  return first ? low : high
}

/** When something is highest in a span. */
function findHighest(heightAt: (time: number) => number, { start, end }: Span): number {
  let highest = start
  let height = heightAt(start)
  for (let time = start; time < end + STEP_OVERHEAD_MS; time += STEP_OVERHEAD_MS) {
    const one = Math.min(time, end)
    const oneHeight = heightAt(one)
    if (oneHeight > height) [highest, height] = [one, oneHeight]
  }
  // Within a step of it there is only one top, so close in from both sides.
  let low = Math.max(start, highest - STEP_OVERHEAD_MS)
  let high = Math.min(end, highest + STEP_OVERHEAD_MS)
  while (high - low > PRECISION_MS) {
    const third = (high - low) / 3
    if (heightAt(low + third) < heightAt(high - third)) low += third
    else high -= third
  }
  return (low + high) / 2
}
