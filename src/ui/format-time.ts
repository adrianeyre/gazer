import { toWallTime } from '../data/time-zone.ts'
import { text } from '../text/text.ts'

/* Times are in the time zone of the Observer's place. Without one, they are in the device's own. */

const DATE = { day: 'numeric', month: 'short', year: 'numeric' } as const

/** Such as "Tue 29 Dec 2026". */
export const formatDate = (time: Date, timeZone?: string) =>
  time.toLocaleDateString(text.locale, { timeZone, weekday: 'short', ...DATE }).replace(',', '')

const HOURS = { hour: '2-digit', minute: '2-digit' } as const

/** Such as "18:42". */
export const formatHours = (time: Date, timeZone?: string) =>
  time.toLocaleTimeString(text.locale, { timeZone, ...HOURS })

/** Such as "18:42 GMT". */
export const formatHoursAndZone = (time: Date, timeZone?: string) =>
  time.toLocaleTimeString(text.locale, { timeZone, ...HOURS, timeZoneName: 'short' })

/** Such as "18:00:05 GMT". */
export const formatClock = (time: Date, timeZone?: string) =>
  time.toLocaleTimeString(text.locale, {
    timeZone,
    ...HOURS,
    second: '2-digit',
    timeZoneName: 'short',
  })

/** The name of a time zone at a time, such as "Japan Standard Time". */
export function nameTimeZone(time: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat(text.locale, {
    timeZone,
    timeZoneName: 'long',
  }).formatToParts(time)
  return parts.find(({ type }) => type === 'timeZoneName')?.value ?? timeZone
}

/** How many days on the calendar one time is after another, in a time zone. */
export function daysBetween(from: Date, to: Date, timeZone?: string): number {
  const [first, second] = [from, to].map((time) => {
    const { year, month, day } = toWallTime(time.getTime(), timeZone)
    return Date.UTC(year, month - 1, day)
  })
  return ((second ?? NaN) - (first ?? NaN)) / 86_400_000
}

/** A time near another, with its date only if that is not the same day. Such as "30 Dec at 08:03". */
export function formatMoment(moment: Date, near: Date, timeZone?: string): string {
  const time = formatHours(moment, timeZone)
  if (daysBetween(near, moment, timeZone) === 0) return time
  const [year, nearYear] = [moment, near].map((one) => toWallTime(one.getTime(), timeZone).year)
  const { day, month } = DATE
  const date = moment.toLocaleDateString(text.locale, {
    timeZone,
    day,
    month,
    ...(year !== nearYear && { year: DATE.year }),
  })
  return text.times.dateAndTime(date, time)
}
