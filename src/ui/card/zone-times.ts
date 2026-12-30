import { toWallTime } from '../../data/time-zone.ts'
import { text } from '../../text/text.ts'
import { formatDate, formatHours, nameTimeZone } from '../format-time.ts'

const MINUTE_MS = 60_000

/** How far the clocks of a time zone are ahead of UTC, in minutes. */
export function offsetOf(time: Date, timeZone: string): number {
  const { year, month, day, hour, minute, second } = toWallTime(time.getTime(), timeZone)
  const wall = Date.UTC(year, month - 1, day, hour, minute, second)
  return Math.round((wall - time.getTime()) / MINUTE_MS)
}

/** Such as "UTC+5:30" or "UTC−3". */
export function formatOffset(minutes: number): string {
  const [hours, rest] = [Math.floor(Math.abs(minutes) / 60), Math.abs(minutes) % 60]
  const sign = minutes < 0 ? '−' : '+'
  return text.landmark.utc(`${sign}${hours}${rest ? `:${String(rest).padStart(2, '0')}` : ''}`)
}

/** The one time that a land's clocks show, or how many there are and how far apart. */
export function formatZones(time: Date, timeZones: readonly string[]): string {
  const offsets = [...new Set(timeZones.map((zone) => offsetOf(time, zone)))].toSorted(
    (a, b) => a - b,
  )
  const [first = 0] = offsets
  const last = offsets.at(-1) ?? first
  if (offsets.length > 1) {
    return text.landmark.zones(offsets.length, formatOffset(first), formatOffset(last))
  }
  const name = nameTimeZone(time, timeZones[0] ?? 'UTC')
  // Some zones have no name of their own, only something like "GMT+05:00".
  if (/\d/.test(name)) return formatOffset(first)
  return text.landmark.withNote(name, formatOffset(first))
}

/** The time in a land, with its date if that is not the Observer's own. */
export function formatLocalTime(time: Date, timeZone: string, ownZone: string): string {
  const hours = formatHours(time, timeZone)
  const [there, here] = [timeZone, ownZone].map((zone) => formatDate(time, zone))
  return there === here ? hours : text.landmark.withNote(hours, there ?? '')
}
