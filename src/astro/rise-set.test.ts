import { describe, expect, test } from 'vitest'
import { bodyRiseSet, constellationAt, moonPhaseName, starRiseSet } from './rise-set.ts'

const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const SVALBARD = { latitude: 78.22, longitude: 15.65, heightKm: 0 }
const SIRIUS = { rightAscension: 101.287, declination: -16.716 }
const POLARIS = { rightAscension: 37.95, declination: 89.264 }
const MINUTE = 60_000

const away = (found: Date | null, published: string) =>
  Math.abs((found?.getTime() ?? NaN) - Date.parse(published))

describe('rise and set times', () => {
  test('the Sun rises in London at the right time', () => {
    // Almanacs give 08:06 and 16:02 for London on 1 January.
    const { rise, set } = bodyRiseSet('Sun', GREENWICH, new Date('2027-01-01T00:00:00Z'))
    expect(away(rise, '2027-01-01T08:06:00Z')).toBeLessThan(2 * MINUTE)
    expect(away(set, '2027-01-01T16:02:00Z')).toBeLessThan(2 * MINUTE)
  })

  test('the Sun comes back after a polar night', () => {
    const { rise } = bodyRiseSet('Sun', SVALBARD, new Date('2026-12-29T12:00:00Z'))
    expect(rise?.toISOString().slice(0, 7)).toBe('2027-02')
  })

  test('a star rises about 4 minutes earlier each day', () => {
    const first = starRiseSet(SIRIUS, GREENWICH, new Date('2026-12-29T12:00:00Z')).rise
    const next = starRiseSet(SIRIUS, GREENWICH, new Date('2026-12-30T12:00:00Z')).rise
    const day = ((next?.getTime() ?? NaN) - (first?.getTime() ?? NaN)) / MINUTE
    expect(day).toBeCloseTo(24 * 60 - 3.93, 0)
  })

  test('a star that never sets, or never rises, has neither time', () => {
    const time = new Date('2026-12-29T12:00:00Z')
    const never = { rise: null, set: null }
    expect(starRiseSet(POLARIS, GREENWICH, time)).toEqual(never)
    expect(starRiseSet({ rightAscension: 0, declination: -80 }, GREENWICH, time)).toEqual(never)
  })
})

test.each([
  // A new moon on 6 January 2000 at 18:14, and a full one on 21 January at 04:40.
  ['2000-01-06T18:14:00Z', 'New moon'],
  ['2000-01-10T00:00:00Z', 'Waxing crescent'],
  ['2000-01-14T13:34:00Z', 'First quarter'],
  ['2000-01-17T12:00:00Z', 'Waxing gibbous'],
  ['2000-01-21T04:40:00Z', 'Full moon'],
  ['2000-01-24T12:00:00Z', 'Waning gibbous'],
  ['2000-01-28T07:57:00Z', 'Last quarter'],
  ['2000-02-01T12:00:00Z', 'Waning crescent'],
])('the Moon at %s is a %s', (time, name) => {
  expect(moonPhaseName(new Date(time))).toBe(name)
})

test('a position belongs to a constellation', () => {
  expect(constellationAt(SIRIUS)).toBe('Canis Major')
})
