import { nearestCompassPoint } from '../../astro/compass.ts'
import type { PassMoment, VisiblePass } from '../../data/satellites/visible-passes.ts'
import { toWallTime } from '../../data/time-zone.ts'
import { daysBetween, formatDate, formatHours, formatHoursAndZone } from '../format-time.ts'
import { text } from '../../text/text.ts'

const MINUTE_MS = 60_000

/**
 * The times of a pass to the nearest minute. Nobody needs them closer, and a calendar file with exact
 * ones would give away where the Observer is.
 */
export function roundTimes({ start, peak, end }: VisiblePass) {
  const round = ({ time }: PassMoment) => Math.round(time / MINUTE_MS) * MINUTE_MS
  const from = round(start)
  return {
    start: new Date(from),
    peak: new Date(round(peak)),
    end: new Date(Math.max(round(end), from + MINUTE_MS)),
  }
}

/** Such as "ISS should be visible tonight at 18:42". Cloud is ignored, so it is never certain. */
export const describePass = (
  name: string,
  pass: VisiblePass,
  now: number,
  timeZone: string,
): string => text.passes.describe(name, describeWhen(pass, now, timeZone))

/** Such as "tonight at 18:42". */
export function describeWhen(pass: VisiblePass, now: number, timeZone: string): string {
  const { start, end } = roundTimes(pass)
  if (pass.start.time <= now) return text.passes.nowUntil(formatHours(end, timeZone))
  return text.passes.dayAt(
    describeDay(start, new Date(now), timeZone),
    formatHours(start, timeZone),
  )
}

/** An hour before this belongs to the night before. */
const NIGHT_ENDS_AT = 4
const NOON = 12
const EVENING_STARTS_AT = 17

function describeDay(time: Date, now: Date, timeZone: string): string {
  const { hour } = toWallTime(time.getTime(), timeZone)
  const days = daysBetween(now, time, timeZone)
  const isAfternoonNow = toWallTime(now.getTime(), timeZone).hour >= NOON
  const isSmallHours = hour < NIGHT_ENDS_AT
  if (days === 0) {
    if (isSmallHours || hour >= EVENING_STARTS_AT) return text.passes.tonight
    // Far enough north, it can be dark in the afternoon.
    return hour < NOON ? text.passes.morning : text.passes.afternoon
  }
  if (days === 1) {
    if (isSmallHours && isAfternoonNow) return text.passes.tonight
    return text.passes.tomorrow
  }
  // Without the year, as it is never more than a week away.
  return text.passes.on(formatDate(time, timeZone).replace(/ \d{4}$/, ''))
}

const nameDirection = ({ azimuth }: PassMoment) => nearestCompassPoint(azimuth).name

/** Such as "18:42 to 18:48 GMT". On a night when the clocks change, both ends may need the zone. */
export function describeTimes(pass: VisiblePass, timeZone: string): string {
  const { start, end } = roundTimes(pass)
  const until = formatHoursAndZone(end, timeZone)
  const from = formatHoursAndZone(start, timeZone)
  return text.passes.fromTo(
    zoneIn(from) === zoneIn(until) ? formatHours(start, timeZone) : from,
    until,
  )
}

/** The zone at the end of a time such as "18:42 GMT". */
const zoneIn = (moment: string) => moment.slice(moment.indexOf(' '))

/** Such as "Highest at 18:45, 62° up in the north". */
export function describePeak(pass: VisiblePass, timeZone: string): string {
  const at = formatHours(roundTimes(pass).peak, timeZone)
  return text.passes.peak(at, Math.round(pass.peak.elevation), nameDirection(pass.peak))
}

/** Such as "Goes from north-west to south-east". */
export function describePath({ start, end, endsInShadow }: VisiblePass): string {
  const path = text.passes.path(nameDirection(start), nameDirection(end))
  return endsInShadow ? text.passes.intoShadow(path) : path
}

/** Such as "the next 7 days". Data that is getting old cannot say as much. */
export function describeSpan(until: number, now: number): string {
  const days = Math.max(1, Math.round((until - now) / 86_400_000))
  return days === 1 ? text.passes.nextDay : text.passes.nextDays(days)
}
