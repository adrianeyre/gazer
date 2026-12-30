import { describe, expect, test } from 'vitest'
import type { Place } from '../../astro/place.ts'
import { ISS_CATALOGUE_NUMBER, listSatellites } from './satellite.ts'
import { sightAll } from './sightings.fixture.ts'
// Recorded from CelesTrak on 2026-12-29.
import STATIONS from './stations.fixture.csv?raw'
import { createPassFinder, type VisiblePass } from './visible-passes.ts'

const FROM = Date.parse('2026-12-29T12:00:00Z')
const SECOND = 1000
const HOUR = 3_600_000
const DAY = 24 * HOUR
const TIANGONG = 48274

const at = (latitude: number, longitude: number): Place => ({ latitude, longitude, heightKm: 0 })
const GREENWICH = at(51.4779, -0.0015)
const NEW_YORK = at(40.7128, -74.006)
const SYDNEY = at(-33.8688, 151.2093)
const SINGAPORE = at(1.35, 103.8)
const LIMA = at(-12.05, -77.04)

const list = (fetchedAt = FROM) => listSatellites([{ group: 'stations', csv: STATIONS, fetchedAt }])
const pick = (catalogueNumber: number, fetchedAt = FROM) =>
  list(fetchedAt).find((one) => one.catalogueNumber === catalogueNumber)
const find = (place: Place, number = ISS_CATALOGUE_NUMBER, from = FROM) =>
  createPassFinder()(pick(number), number, place, from).passes

/** Where the ISS is, and whether it is in sunlight. */
function sightIss(place: Place, time: string) {
  const [sighting] = sightAll(list(), place, new Date(time)).filter(
    ({ catalogueNumber }) => catalogueNumber === ISS_CATALOGUE_NUMBER,
  )
  if (!sighting) throw new Error('The ISS was not found')
  return sighting
}
/** The pass, if any, that is going on within a minute of a time. */
const near = (passes: readonly VisiblePass[], time: string) =>
  passes.find(
    ({ start, end }) =>
      start.time < Date.parse(time) + 60 * SECOND && end.time > Date.parse(time) - 60 * SECOND,
  )

// Every Visible Pass in the 7 days, worked out with Skyfield 1.55 from the same elements, with NASA
// JPL's DE421 for the Sun, by looking every 2 seconds. Each has its start, peak and end, then its
// highest elevation, the azimuths at the start, peak and end, and whether it ends in the shadow.
test.each([
  [
    'the ISS from Greenwich',
    GREENWICH,
    ISS_CATALOGUE_NUMBER,
    [['2026-12-30T05:41:32Z', '05:41:32', '05:45:22', 18.3, 185.4, 185.4, 147, false]],
  ],
  [
    'the ISS from New York',
    NEW_YORK,
    ISS_CATALOGUE_NUMBER,
    [
      ['2026-12-30T10:20:16Z', '10:20:16', '10:25:22', 51.3, 53.8, 53.8, 116.4, false],
      ['2026-12-31T09:34:02Z', '09:34:02', '09:36:44', 13.4, 91.2, 91.2, 105.2, false],
      ['2026-12-31T11:06:56Z', '11:08:10', '11:13:18', 29.6, 263.7, 224.9, 151.3, false],
      ['2027-01-01T10:20:44Z', '10:20:44', '10:25:08', 38.1, 167.4, 167.4, 138.4, false],
      ['2027-01-02T09:34:36Z', '09:34:36', '09:36:46', 10.7, 125.4, 125.4, 126.3, false],
      ['2027-01-02T11:07:32Z', '11:07:38', '11:11:56', 10.5, 233.6, 231.8, 178.2, false],
      ['2027-01-03T10:21:28Z', '10:21:28', '10:24:12', 11.4, 185.4, 185.4, 163.1, false],
    ],
  ],
  [
    'the ISS from Singapore, going into the shadow',
    SINGAPORE,
    ISS_CATALOGUE_NUMBER,
    [
      ['2027-01-01T12:47:28Z', '12:51:32', '12:51:32', 32.4, 212.5, 203.3, 203.3, true],
      ['2027-01-02T11:59:18Z', '12:04:30', '12:05:36', 28, 198.7, 125.1, 91.2, true],
      ['2027-01-03T12:47:36Z', '12:52:36', '12:52:38', 20.1, 238.9, 306.4, 307.3, true],
      ['2027-01-04T11:58:46Z', '12:04:08', '12:06:44', 47.5, 224.2, 305.6, 17.6, true],
    ],
  ],
  [
    'Tiangong from Lima',
    LIMA,
    TIANGONG,
    [
      ['2026-12-31T00:17:10Z', '00:21:58', '00:22:44', 20, 336.9, 44.8, 65.4, true],
      ['2026-12-31T10:06:42Z', '10:11:32', '10:16:22', 18.3, 207.6, 141.8, 75.3, false],
      ['2027-01-01T00:55:20Z', '01:00:28', '01:02:50', 45.6, 302.5, 221.3, 150.5, true],
      ['2027-01-01T23:59:30Z', '00:02:12', '00:07:26', 61.8, 322.8, 42.4, 127.7, false],
      ['2027-01-02T09:46:38Z', '09:51:54', '09:57:06', 48.5, 221, 138.1, 56.6, false],
      ['2027-01-03T00:36:06Z', '00:40:48', '00:45:34', 17.2, 283.4, 218.4, 153.1, false],
      ['2027-01-03T08:52:38Z', '08:53:32', '08:58:26', 20.6, 165, 141.2, 72.6, false],
      ['2027-01-04T09:32:40Z', '09:32:40', '09:37:16', 42.1, 354.4, 354.4, 38.5, false],
    ],
  ],
] as const)('%s agrees with Skyfield to within 5 seconds', (_, place, number, expected) => {
  const passes = find(place, number)
  expect(passes).toHaveLength(expected.length)
  for (const [index, [start, peak, end, elevation, ...rest]] of expected.entries()) {
    const pass = passes[index]
    if (!pass) throw new Error('Not found')
    const [startAzimuth, peakAzimuth, endAzimuth, endsInShadow] = rest
    // The peak and the end are given without their date, which may be the next one.
    const after = (time: string) => {
      const same = Date.parse(`${start.slice(0, 11)}${time}Z`)
      return same < Date.parse(start) ? same + DAY : same
    }
    for (const [moment, time, azimuth] of [
      [pass.start, Date.parse(start), startAzimuth],
      [pass.peak, after(peak), peakAzimuth],
      [pass.end, after(end), endAzimuth],
    ] as const) {
      expect(Math.abs(moment.time - time)).toBeLessThan(5 * SECOND)
      expect(Math.abs(moment.azimuth - azimuth)).toBeLessThan(3)
    }
    expect(Math.abs(pass.peak.elevation - elevation)).toBeLessThan(0.5)
    expect(pass.endsInShadow).toBe(endsInShadow)
  }
})

// NASA JPL Horizons (https://ssd.jpl.nasa.gov/horizons/), read on 2026-12-29: target -125544,
// airless, every second. It uses its own data for the ISS, from the same day as the elements here. It
// does not say when the ISS is in the shadow, so these are the times that do not depend on that.
test.each([
  ['peak', 'New York', NEW_YORK, '2026-12-31T11:08:11Z', 224.6, 29.56],
  ['end', 'New York', NEW_YORK, '2026-12-31T11:13:20Z', 151.2, 0],
  ['peak', 'Sydney', SYDNEY, '2026-12-30T09:39:58Z', 306.4, 13.39],
  ['end', 'Sydney', SYDNEY, '2026-12-30T09:44:35Z', 4.8, 0],
  ['start', 'Singapore', SINGAPORE, '2027-01-02T11:59:18Z', 198.8, 0],
  ['peak', 'Singapore', SINGAPORE, '2027-01-02T12:04:31Z', 125.5, 28.03],
  ['end', 'Greenwich', GREENWICH, '2026-12-30T05:45:23Z', 146.9, 0],
] as const)(
  'the %s of an ISS pass over %s is within a minute of JPL Horizons',
  (moment, _, place, time, azimuth, elevation) => {
    const found = near(find(place), time)?.[moment]
    if (!found) throw new Error('Not found')
    expect(Math.abs(found.time - Date.parse(time))).toBeLessThan(60 * SECOND)
    expect(Math.abs(found.azimuth - azimuth)).toBeLessThan(2)
    expect(Math.abs(found.elevation - elevation)).toBeLessThan(0.5)
  },
)

describe('what does not count', () => {
  test.each([
    ['by day', SINGAPORE, '2026-12-30T01:16:40Z', 26.4],
    ['in bright twilight, with the Sun 4.7 degrees down', NEW_YORK, '2026-12-30T11:56:20Z', 17.1],
    ['that stays below 10 degrees', SINGAPORE, '2027-01-04T22:02:40Z', 3.5],
  ])('a crossing %s', (_, place, time, elevation) => {
    const sighting = sightIss(place, time)
    // It really is there, and in sunlight.
    expect(sighting.position.elevation).toBeCloseTo(elevation, 0)
    expect(sighting.isSunlit).toBe(true)
    expect(near(find(place), time)).toBeUndefined()
  })

  test('one that gets above 10 degrees only once it is in the shadow', () => {
    // Skyfield has it reach 14.3 degrees, but only 6.6 while it is in sunlight.
    const { position, isSunlit } = sightIss(SINGAPORE, '2026-12-30T12:53:20Z')
    expect(position.elevation).toBeGreaterThan(14)
    expect(isSunlit).toBe(false)
    const passes = find(SINGAPORE)
    for (const minute of ['48', '50', '52']) {
      expect(near(passes, `2026-12-30T12:${minute}:00Z`)).toBeUndefined()
    }
  })

  test('a satellite that is not on the Bright List', () => {
    const SARAMAGO = 100_000
    expect(find(SYDNEY, SARAMAGO)).toEqual([])
    const visual = listSatellites([{ group: 'visual', csv: STATIONS, fetchedAt: FROM }])
    const bright = visual.find(({ catalogueNumber }) => catalogueNumber === SARAMAGO)
    expect(createPassFinder()(bright, SARAMAGO, SYDNEY, FROM).passes).not.toEqual([])
  })

  test('anywhere that never gets dark', () => {
    expect(find(at(-75, 0))).toEqual([])
  })
})

describe('the time it looks at', () => {
  const [first] = find(NEW_YORK)
  if (!first) throw new Error('Not found')

  test('a pass that has begun still has its true start, until it ends', () => {
    const [same] = find(NEW_YORK, ISS_CATALOGUE_NUMBER, first.end.time - SECOND)
    expect(Math.abs((same?.start.time ?? NaN) - first.start.time)).toBeLessThan(SECOND)
    const next = find(NEW_YORK, ISS_CATALOGUE_NUMBER, first.end.time)[0]
    expect(next?.start.time).toBeGreaterThan(first.end.time)
  })

  const predict = (fetchedAt: number, from = FROM) =>
    createPassFinder()(pick(ISS_CATALOGUE_NUMBER, fetchedAt), ISS_CATALOGUE_NUMBER, NEW_YORK, from)

  test('is 7 days, or less when the data is too old for that', () => {
    expect(predict(FROM)).toMatchObject({ from: FROM, until: FROM + 7 * DAY })
    const older = predict(FROM - 5 * DAY)
    expect(older.until).toBe(FROM + 2 * DAY)
    expect(older.passes).toHaveLength(3)
    expect(predict(FROM - 8 * DAY)).toMatchObject({ until: FROM, passes: [] })
  })

  test('a satellite that is not loaded has none', () => {
    expect(createPassFinder()(undefined, 1, NEW_YORK, FROM)).toMatchObject({ passes: [] })
  })
})

test('the nights are worked out afresh for another place', () => {
  const finder = createPassFinder()
  const iss = pick(ISS_CATALOGUE_NUMBER)
  const findIn = (place: Place) => finder(iss, ISS_CATALOGUE_NUMBER, place, FROM).passes
  expect(findIn(NEW_YORK)).toEqual(find(NEW_YORK))
  expect(findIn(SINGAPORE)).toEqual(find(SINGAPORE))
})
