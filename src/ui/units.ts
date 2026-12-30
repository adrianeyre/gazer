import { useSettingsStore, type Units } from '../store/settings-store.ts'
import { text } from '../text/text.ts'

/*
 * Every distance, height, size and speed goes through here, so that the choice of units applies to
 * all of them. Gazer works in kilometres and metres everywhere else.
 */

const KM_PER_MILE = 1.609344
const METRES_PER_FOOT = 0.3048

const chosenUnits = () => useSettingsStore.getState().units

/** Rounds to a whole number, or to fewer significant figures. */
export const formatNumber = (value: number, figures?: number) =>
  Math.round(figures ? Number(value.toPrecision(figures)) : value).toLocaleString(text.locale)

export const toMiles = (km: number) => km / KM_PER_MILE
export const toFeet = (metres: number) => metres / METRES_PER_FOOT

/** How far away something is, such as "12.3 km", "35,790 km" or "149.6 million km". */
export function formatDistance(km: number, units: Units = chosenUnits()): string {
  const isMetric = units === 'metric'
  const amount = isMetric ? km : toMiles(km)
  const [small, large] = isMetric
    ? [text.units.km, text.units.millionKm]
    : [text.units.miles, text.units.millionMiles]
  if (amount < 100) return small(amount.toFixed(1))
  if (amount < 1e6) return small(formatNumber(amount, 4))
  return large(formatDecimal(amount / 1e6))
}

/** A distance that is only about right, such as "25 km". */
export const formatRange = (km: number, units: Units = chosenUnits()): string =>
  units === 'metric' ? text.units.km(formatNumber(km)) : text.units.miles(formatNumber(toMiles(km)))

/** A height or a length on a human scale, such as "10,100 m". */
export const formatMetres = (metres: number, units: Units = chosenUnits()): string =>
  units === 'metric'
    ? text.units.metres(formatNumber(metres, 3))
    : text.units.feet(formatNumber(toFeet(metres), 3))

/** How high a mountain is, to the nearest metre or foot. */
export const formatHeight = (metres: number, units: Units = chosenUnits()): string =>
  units === 'metric'
    ? text.units.metres(formatNumber(metres))
    : text.units.feet(formatNumber(toFeet(metres)))

/** The area of a land, such as "0.44 km²", "242,500 km²" or "30.4 million km²". */
export function formatArea(squareKm: number, units: Units = chosenUnits()): string {
  const [amount, write] =
    units === 'metric'
      ? [squareKm, text.units.squareKm]
      : [squareKm / KM_PER_MILE ** 2, text.units.squareMiles]
  if (amount < 100) return write(String(Number(amount.toPrecision(2))))
  return write(formatLarge(amount, 4))
}

/** A large count, such as "501", "67.3 million" or "1.55 billion". */
export function formatLarge(amount: number, figures = 3): string {
  if (amount >= 1e9) return text.units.billion(String(Number((amount / 1e9).toPrecision(3))))
  if (amount >= 1e6) return text.units.million(String(Number((amount / 1e6).toPrecision(3))))
  return formatNumber(amount, amount < 1000 ? undefined : figures)
}

export const formatKmPerHour = (speed: number, units: Units = chosenUnits()): string =>
  units === 'metric'
    ? text.units.kmPerHour(formatNumber(speed, 3))
    : text.units.milesPerHour(formatNumber(toMiles(speed), 3))

export const formatKmPerSecond = (speed: number, units: Units = chosenUnits()): string =>
  units === 'metric'
    ? text.units.kmPerSecond(formatDecimal(speed))
    : text.units.milesPerSecond(formatDecimal(toMiles(speed)))

/** A temperature that is only about right, such as "464 °C". */
export function formatTemperature(celsius: number, units: Units = chosenUnits()): string {
  const [value, write] =
    units === 'metric'
      ? [celsius, text.units.celsius]
      : [(celsius * 9) / 5 + 32, text.units.fahrenheit]
  return write(formatNumber(value, 3).replace('-', '−'))
}

const formatDecimal = (value: number) =>
  value.toLocaleString(text.locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
