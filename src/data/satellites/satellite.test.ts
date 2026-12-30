import { describe, expect, test } from 'vitest'
// Recorded from CelesTrak on 2026-12-29. The ISS elements are for 2026-12-28 16:02 UTC.
import STATIONS from './stations.fixture.csv?raw'
import type { SkyDirection } from '../../astro/sky-position.ts'
import {
  findInSky,
  ISS_CATALOGUE_NUMBER,
  listSatellites,
  readSatellites,
  sightSatellites,
  SLICE_SIZE,
  summariseOrbit,
  toSlices,
  type GroupDownload,
} from './satellite.ts'
import { sightAll } from './sightings.fixture.ts'

const GREENWICH = { latitude: 51.4779, longitude: -0.0015, heightKm: 0.046 }

const [iss] = readSatellites(STATIONS).filter(
  ({ catalogueNumber }) => catalogueNumber === ISS_CATALOGUE_NUMBER,
)
if (!iss) throw new Error('The recorded data has no ISS')

/** The angle between two directions. Azimuth alone means little near the top of the sky. */
function degreesApart(a: SkyDirection, b: SkyDirection): number {
  const cosine =
    sin(a.elevation) * sin(b.elevation) +
    cos(a.elevation) * cos(b.elevation) * cos(a.azimuth - b.azimuth)
  return (Math.acos(Math.min(1, cosine)) * 180) / Math.PI
}
const sin = (degrees: number) => Math.sin((degrees * Math.PI) / 180)
const cos = (degrees: number) => Math.cos((degrees * Math.PI) / 180)

// NASA JPL Horizons (https://ssd.jpl.nasa.gov/horizons/), read on 2026-12-29: target -125544, seen
// from Greenwich, airless apparent azimuth and elevation, and distance converted from au.
test.each([
  ['2026-12-29T00:03:00Z', 134.790838, 17.749162, 1114.11],
  ['2026-12-29T01:35:00Z', 243.099198, 6.313744, 1761.86],
  ['2026-12-29T01:39:00Z', 158.139034, 60.914141, 479.62],
  ['2026-12-29T03:16:00Z', 75.979852, 72.003191, 442.69],
  ['2026-12-29T04:52:00Z', 231.613439, 49.915076, 538.68],
])('the ISS at %s is within a degree of JPL Horizons', (time, azimuth, elevation, distanceKm) => {
  const position = findInSky(iss, GREENWICH, new Date(time))
  if (!position) throw new Error('No position')
  expect(degreesApart(position, { azimuth, elevation })).toBeLessThan(1)
  expect(Math.abs(position.azimuth - azimuth)).toBeLessThan(1)
  expect(Math.abs(position.elevation - elevation)).toBeLessThan(1)
  expect(Math.abs(position.distanceKm - distanceKm)).toBeLessThan(10)
})

test('the shape of the orbit of the ISS is as published', () => {
  // NASA gives 51.6 degrees, about 93 minutes and 413 to 422 km above the equator's radius.
  const { tiltDegrees, periodMinutes, lowestKm, highestKm, launchYear } = summariseOrbit(iss)
  expect(tiltDegrees).toBeCloseTo(51.6, 1)
  expect(periodMinutes).toBeCloseTo(92.9, 0)
  expect(lowestKm).toBeGreaterThan(400)
  expect(highestKm).toBeLessThan(435)
  expect(highestKm).toBeGreaterThan(lowestKm)
  expect(launchYear).toBe(1998)
})

test('reads every satellite, including a 6-digit catalogue number', () => {
  const satellites = readSatellites(STATIONS)
  expect(satellites).toHaveLength(6)
  expect(satellites[0]).toMatchObject({ name: 'ISS (ZARYA)', catalogueNumber: 25544 })
  expect(satellites.map(({ catalogueNumber }) => catalogueNumber)).toContain(100000)
})

test('a name in quotes can hold a comma', () => {
  const [satellite] = readSatellites(STATIONS.replace('ISS (ZARYA)', '"ISS, ZARYA"'))
  expect(satellite).toMatchObject({ name: 'ISS, ZARYA', catalogueNumber: 25544 })
})

test('an orbit that cannot be worked out gives no position', () => {
  const [broken] = readSatellites(STATIONS.replace('.0006473', '1.5'))
  if (!broken) throw new Error('No satellite')
  expect(findInSky(broken, GREENWICH, new Date('2026-12-29T00:03:00Z'))).toBeNull()
})

const FETCHED_AT = Date.parse('2026-12-29T06:00:00Z')
const DAY = 24 * 3_600_000

const stations = { group: 'stations', csv: STATIONS, fetchedAt: FETCHED_AT } as const
const listed = listSatellites([stations])

const sight = (time: string | number, satellites = listed) =>
  sightAll(satellites, GREENWICH, new Date(time))
const sightIss = (time: string | number) => {
  const [found] = sight(time).filter((one) => one.catalogueNumber === ISS_CATALOGUE_NUMBER)
  if (!found) throw new Error('The ISS was not found')
  return found
}

// Worked out with Skyfield 1.55 (https://rhodesmill.org/skyfield/) from the same elements, with
// NASA JPL's DE421 for the Sun.
test.each([
  ['2026-12-29T00:03:00Z', 134.67, 17.74, 1114.5, 422.94, 7.6622, false],
  ['2026-12-29T01:39:00Z', 157.55, 60.89, 479.7, 423.17, 7.6631, false],
  ['2026-12-29T03:16:00Z', 76.24, 71.69, 443.4, 422.43, 7.6644, false],
  ['2026-12-29T04:54:56Z', 126.1, 15.48, 1199.6, 419.2, 7.6665, true],
  ['2026-12-29T12:00:00Z', 92.37, -61.01, 11628.8, 428.18, 7.6526, true],
])(
  'everything about the ISS at %s agrees with Skyfield',
  (time, azimuth, elevation, distanceKm, heightKm, speedKmS, isSunlit) => {
    const { position, ...rest } = sightIss(time)
    expect(degreesApart(position, { azimuth, elevation })).toBeLessThan(0.05)
    expect(Math.abs(position.distanceKm - distanceKm)).toBeLessThan(2)
    expect(Math.abs(rest.heightKm - heightKm)).toBeLessThan(0.5)
    expect(rest.speedKmS).toBeCloseTo(speedKmS, 2)
    expect(rest.isSunlit).toBe(isSunlit)
  },
)

// When Skyfield has it enter or leave the Earth's shadow.
test.each([
  ['leaves', '2026-12-29T00:16:12Z', true],
  ['enters', '2026-12-29T01:13:24Z', false],
  ['leaves', '2026-12-29T01:49:07Z', true],
  ['enters', '2026-12-29T02:46:19Z', false],
  ['leaves', '2026-12-29T04:54:56Z', true],
  ['enters', '2026-12-29T05:52:10Z', false],
])('the ISS %s the shadow at %s, to within 10 seconds', (_, time, isSunlitAfter) => {
  expect(sightIss(Date.parse(time) - 10_000).isSunlit).toBe(!isSunlitAfter)
  expect(sightIss(Date.parse(time) + 10_000).isSunlit).toBe(isSunlitAfter)
})

test('its motion is how its position changes', () => {
  const start = Date.parse('2026-12-29T01:39:00Z')
  const [before, now, after] = [start - 500, start, start + 500].map(sightIss)
  if (!before || !now || !after) throw new Error('Not found')
  const one = listed.filter(({ catalogueNumber }) => catalogueNumber === ISS_CATALOGUE_NUMBER)
  const [, , , east = NaN, north = NaN, up = NaN] = sightSatellites(one, GREENWICH, new Date(start))
  const along = after.position.distanceKm - before.position.distanceKm
  // Its motion along the line of sight is what changes its distance.
  const { azimuth, elevation } = now.position
  const towards =
    cos(elevation) * (sin(azimuth) * east + cos(azimuth) * north) + sin(elevation) * up
  expect(towards).toBeCloseTo(along, 2)
})

test('a satellite whose orbit cannot be worked out is skipped, and the others are not', () => {
  const csv = STATIONS.replace('.0006473', '1.5')
  const numbers = sight(FETCHED_AT, listSatellites([{ ...stations, csv }])).map(
    ({ catalogueNumber }) => catalogueNumber,
  )
  expect(numbers).not.toContain(ISS_CATALOGUE_NUMBER)
  expect(numbers).toContain(48274)
  expect(numbers).toContain(100000)
})

test.each([-1, 1])('satellites go once the time is over 7 days away (%d)', (side) => {
  expect(sight(FETCHED_AT + side * 7 * DAY)).toHaveLength(3)
  expect(sight(FETCHED_AT + side * (7 * DAY + 1))).toEqual([])
})

type Downloads = readonly GroupDownload[]
const bright = (downloads: Downloads) =>
  listSatellites(downloads)
    .filter(({ isBright }) => isBright)
    .map(({ name }) => name)
    .toSorted()
const issFetchedAt = (downloads: Downloads) =>
  listSatellites(downloads).find(({ name }) => name === 'ISS')?.fetchedAt

describe('the list of satellites', () => {
  const [header = '', issRow = '', , cssRow = '', , , saramagoRow = ''] = STATIONS.split('\r\n')
  const HST = saramagoRow.replace('SARAMAGO', 'HST').replace(',100000,', ',20580,')
  const visual = (...rows: string[]) => ({
    group: 'visual' as const,
    csv: [header, ...rows, ''].join('\r\n'),
    fetchedAt: FETCHED_AT,
  })

  const active = (...rows: string[]) => ({ ...visual(...rows), group: 'active' as const })

  test('has each space station once, without its modules, under the name people know', () => {
    expect(listed.map(({ name, kind }) => [name, kind])).toEqual([
      ['ISS', 'spaceStations'],
      ['Tiangong', 'spaceStations'],
      ['SARAMAGO', 'otherSatellites'],
    ])
  })

  test('has a satellite in both groups once', () => {
    const both = listSatellites([stations, visual(issRow, cssRow, HST)])
    expect(both.map(({ name }) => name).toSorted()).toEqual(['HST', 'ISS', 'SARAMAGO', 'Tiangong'])
  })

  test('counts only space stations and the Bright List as bright', () => {
    expect(bright([stations])).toEqual(['ISS', 'Tiangong'])
    expect(bright([stations, visual(HST)])).toEqual(['HST', 'ISS', 'Tiangong'])
    // In both groups, whichever is read first.
    const all = ['ISS', 'SARAMAGO', 'Tiangong']
    expect(bright([stations, visual(saramagoRow)])).toEqual(all)
    expect(bright([visual(saramagoRow), stations])).toEqual(all)
  })

  test('uses the newest orbit of a satellite in both groups', () => {
    const newer = { ...visual(issRow), fetchedAt: FETCHED_AT + 1 }
    expect(issFetchedAt([stations, newer])).toBe(FETCHED_AT + 1)
    expect(issFetchedAt([newer, stations])).toBe(FETCHED_AT + 1)
  })

  describe('with the full catalogue', () => {
    const FAINT = saramagoRow.replace('SARAMAGO', 'STARLINK-1008').replace(',100000,', ',44714,')
    const everything = active(issRow, cssRow, saramagoRow, HST, FAINT)

    test('does not repeat a satellite that was there already', () => {
      const all = listSatellites([stations, visual(HST), everything])
      const names = all.map(({ name }) => name)
      expect(names.toSorted()).toEqual(['HST', 'ISS', 'SARAMAGO', 'STARLINK-1008', 'Tiangong'])
    })

    test('never counts one that is only in the full catalogue as bright', () => {
      expect(bright([stations, visual(HST), everything])).toEqual(['HST', 'ISS', 'Tiangong'])
      expect(bright([everything])).toEqual(['ISS', 'Tiangong'])
    })

    test('knows which are there by default', () => {
      const all = listSatellites([stations, visual(HST), everything])
      const added = all.filter(({ isDefault }) => !isDefault).map(({ name }) => name)
      expect(added).toEqual(['STARLINK-1008'])
    })

    test('leaves out a ship that has docked since an older download', () => {
      const poiskRow = STATIONS.split('\r\n')[2] ?? ''
      const flying = poiskRow.replace('15.50035822', '15.6')
      const older = { ...stations, csv: [header, flying, ''].join('\r\n') }
      const newer = { ...active(issRow, poiskRow), fetchedAt: FETCHED_AT + 1 }
      expect(listSatellites([older]).map(({ name }) => name)).toEqual(['POISK'])
      expect(listSatellites([older, newer]).map(({ name }) => name)).toEqual(['ISS'])
    })

    test('is split into slices, the default satellites first and the ISS at their end', () => {
      const rows = Array.from({ length: SLICE_SIZE + 1 }, (_, index) =>
        FAINT.replace(',44714,', `,${50_000 + index},`),
      )
      const slices = toSlices(listSatellites([stations, active(...rows)]))
      expect(slices.map(({ length }) => length)).toEqual([3, SLICE_SIZE, 1])
      expect(slices[0]?.map(({ name }) => name)).toEqual(['SARAMAGO', 'Tiangong', 'ISS'])
    })
  })
})
