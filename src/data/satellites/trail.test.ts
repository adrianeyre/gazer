import { expect, test } from 'vitest'
import { distanceKm } from '../../astro/great-circle.ts'
import { shortestTurn } from '../../astro/angles.ts'
import { inertialToEarthFixed, toEarthFixed } from '../../astro/sky-position.ts'
import { ISS_CATALOGUE_NUMBER, listSatellites } from './satellite.ts'
import { sightAll } from './sightings.fixture.ts'
import STATIONS from './stations.fixture.csv?raw'
import { traceTrail } from './trail.ts'

const TIME = Date.parse('2026-12-29T12:00:00Z')
const DAY = 86_400_000
const satellites = listSatellites([{ group: 'stations', csv: STATIONS, fetchedAt: TIME }])
const iss = satellites.find(({ catalogueNumber }) => catalogueNumber === ISS_CATALOGUE_NUMBER)
const trail = traceTrail(iss, ISS_CATALOGUE_NUMBER, TIME)
const { points, periodMs } = trail

test('covers one and a half orbits each side of the time', () => {
  // The ISS goes round about 15.5 times a day.
  expect(periodMs / 60_000).toBeCloseTo(92.9, 0)
  expect(points[0]?.time).toBe(TIME - 1.5 * periodMs)
  expect(TIME + 1.5 * periodMs - (points.at(-1)?.time ?? 0)).toBeLessThan(periodMs / 90)
})

test('the ground below is where the satellite is straight overhead at that moment', () => {
  if (!iss) throw new Error('No ISS')
  for (const { time, ground } of points.filter((_, index) => index % 40 === 0)) {
    const [sighting] = sightAll([iss], { ...ground, heightKm: 0 }, new Date(time))
    expect(sighting?.position.elevation).toBeGreaterThan(89.99)
    // At its height, as nothing else is between them.
    expect(sighting?.position.distanceKm).toBeCloseTo(sighting?.heightKm ?? NaN, 1)
  }
})

test('the path through space is over the ground track at each moment', () => {
  for (const { time, orbit, ground } of points) {
    const { x, y, z } = inertialToEarthFixed(orbit, new Date(time))
    const below = toEarthFixed({ ...ground, heightKm: 0 })
    const cosine =
      (x * below.x + y * below.y + z * below.z) /
      (Math.hypot(x, y, z) * Math.hypot(below.x, below.y, below.z))
    expect(cosine).toBeGreaterThan(0.99999)
  }
})

test('crosses the 180 degree line in small steps, with every longitude in range', () => {
  const crossings = points.filter(({ ground }, index) => {
    const before = points[index - 1]?.ground
    return before && Math.abs(ground.longitude - before.longitude) > 180
  })
  // Once in each orbit.
  expect(crossings).toHaveLength(3)
  points.forEach(({ ground }, index) => {
    expect(Math.abs(ground.longitude)).toBeLessThanOrEqual(180)
    const before = points[index - 1]?.ground
    if (!before) return
    expect(distanceKm(before, ground)).toBeLessThan(240)
    expect(Math.abs(shortestTurn(ground.longitude - before.longitude))).toBeLessThan(5)
  })
})

test('each orbit crosses the equator further west, as the Earth turns below it', () => {
  const northward = points.flatMap(({ ground }, index) => {
    const before = points[index - 1]?.ground
    return before && before.latitude < 0 && ground.latitude >= 0 ? [ground.longitude] : []
  })
  expect(northward.length).toBeGreaterThanOrEqual(2)
  expect(shortestTurn((northward[1] ?? NaN) - (northward[0] ?? NaN))).toBeCloseTo(-23.3, -0.5)
})

test('there is no path without the satellite, or too far from its data', () => {
  const none = { periodMs: 0, points: [] }
  expect(traceTrail(undefined, 1, TIME)).toMatchObject(none)
  expect(traceTrail(iss, ISS_CATALOGUE_NUMBER, TIME + 8 * DAY)).toMatchObject(none)
})
