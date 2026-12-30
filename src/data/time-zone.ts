import lookUpTimeZone from '@photostructure/tz-lookup'
import type { Position } from '../astro/place.ts'

export const deviceTimeZone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone

const found = new WeakMap<Position, string>()

/**
 * The time zone of a place, such as "Asia/Tokyo". Unless the place says what it is, this is looked up
 * from a coarse map, which can be wrong near a border.
 */
export function timeZoneOf(place: Position & { timeZone?: string }): string {
  const known = found.get(place)
  if (known !== undefined) return known
  const candidates = [place.timeZone, lookUpTimeZone(place.latitude, place.longitude)]
  // An old browser may not know a new zone.
  const zone = candidates.find((one) => one !== undefined && isKnown(one)) ?? deviceTimeZone()
  found.set(place, zone)
  return zone
}

function isKnown(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone }).format()
    return true
  } catch {
    return false
  }
}

/** What a clock and calendar on the wall say. `month` is from 1. */
export interface WallTime {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

const formats = new Map<string | undefined, Intl.DateTimeFormat>()

/** What clocks say in a time zone. Without one, it is the device's own. */
export function toWallTime(time: number, timeZone?: string): WallTime {
  let format = formats.get(timeZone)
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    })
    formats.set(timeZone, format)
  }
  const parts = new Map(format.formatToParts(time).map(({ type, value }) => [type, Number(value)]))
  const read = (type: Intl.DateTimeFormatPartTypes) => parts.get(type) ?? NaN
  return {
    year: read('year'),
    month: read('month'),
    day: read('day'),
    hour: read('hour'),
    minute: read('minute'),
    second: read('second'),
  }
}

const DAY_MS = 86_400_000

/**
 * When clocks in a time zone say this. If they say it twice, it is the first time. If they skip it,
 * it is as long after the change as it would have been. The day may be past the end of the month.
 */
export function fromWallTime(wall: WallTime, timeZone?: string): number {
  const asUtc = readAsUtc(wall)
  const offsetAt = (time: number) => readAsUtc(toWallTime(time, timeZone)) - time
  // No zone changes twice in two days.
  const before = asUtc - offsetAt(asUtc - DAY_MS)
  const after = asUtc - offsetAt(asUtc + DAY_MS)
  return [before, after].find((time) => time + offsetAt(time) === asUtc) ?? before
}

function readAsUtc({ year, month, day, hour, minute, second }: WallTime): number {
  // Unlike `Date.UTC`, this does not take the year 20 for 1920.
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  return date.setUTCHours(hour, minute, second, 0)
}
