import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { LOW_ORBIT } from '../data/satellites/sightings.fixture.ts'
import { bodyToSky } from '../astro/solar-system.ts'
import type { SatelliteInfo } from '../data/satellites/satellite.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { showStations } from '../store/satellites.fixture.ts'
import { toScene } from './scene-space.ts'
import {
  findLabelled,
  findSkySatellites,
  markOf,
  satelliteVisibility,
  type SkySatellite,
} from './sky-satellites.ts'

const GREENWICH = { latitude: 51.4779, longitude: -0.0015, heightKm: 0.046 }
const FETCHED_AT = Date.parse('2026-12-29T00:00:00Z')

let stop = () => {}
beforeEach(async () => {
  vi.useFakeTimers({ now: FETCHED_AT, toFake: ['Date'] })
  useClockStore.getState().returnToLive()
  useObserverStore.getState().choosePlace({ name: 'Greenwich', ...GREENWICH })
  stop = await showStations(FETCHED_AT)
})
afterEach(() => {
  stop()
  useObserverStore.getState().forgetPlace()
  vi.useRealTimers()
})

function look(time: string, place = GREENWICH) {
  const at = new Date(time)
  const sun = bodyToSky('Sun', place, at)
  // The first look asks the worker, which has answered by the second.
  findSkySatellites(place, at, sun)
  return findSkySatellites(place, at, sun)
}
const findIss = (time: string, place = GREENWICH) =>
  look(time, place).find(({ satellite }) => satellite.name === 'ISS')

test('the ISS appears in the direction that NASA JPL gives', () => {
  // JPL Horizons: azimuth 134.79 and elevation 17.75, so to the south-east and fairly low.
  const iss = findIss('2026-12-29T00:03:00Z')
  if (!iss) throw new Error('The ISS is not in the sky')
  const { x, y, z } = toScene(iss.position)
  // East is X, up is Y and south is Z.
  expect(x).toBeCloseTo(0.676, 2)
  expect(y).toBeCloseTo(0.305, 2)
  expect(z).toBeCloseTo(0.671, 2)
})

test('only satellites that are Overhead appear', () => {
  expect(findIss('2026-12-29T12:00:00Z')).toBeUndefined()
  for (const { position } of look('2026-12-29T00:03:00Z')) {
    expect(position.elevation).toBeGreaterThan(0)
  }
})

test('the shared rule decides which are Visible', () => {
  expect(findIss('2026-12-29T00:03:00Z')?.visibility).toEqual({
    isVisible: false,
    reason: 'in-shadow',
  })
  // It has just left the shadow, before dawn.
  expect(findIss('2026-12-29T04:55:10Z')?.visibility).toEqual({ isVisible: true })
  // Half an orbit from the middle of the shadow, seen from below it.
  const byDay = findIss('2026-12-29T02:17:00Z', findPlaceBelowIss('2026-12-29T02:17:00Z'))
  expect(byDay?.visibility).toEqual({ isVisible: false, reason: 'daylight' })
})

function findPlaceBelowIss(time: string) {
  for (let latitude = -50; latitude <= 50; latitude += 10) {
    for (let longitude = -180; longitude < 180; longitude += 10) {
      const place = { latitude, longitude, heightKm: 0 }
      const position = findIss(time, place)?.position
      if (position && position.elevation > 30) return place
    }
  }
  throw new Error('Nowhere has the ISS up')
}

function makeSatellite(changes: Partial<SatelliteInfo>): SkySatellite {
  const satellite = {
    name: 'SL-16 R/B',
    catalogueNumber: 1,
    kind: 'otherSatellites' as const,
    isBright: true,
    fetchedAt: 0,
    path: LOW_ORBIT,
    ...changes,
  }
  const position = { azimuth: 0, elevation: 45, distanceKm: 900 }
  return { satellite, position, visibility: { isVisible: true } }
}
const ISS = makeSatellite({ name: 'ISS', catalogueNumber: 25544, kind: 'spaceStations' })
const TIANGONG = makeSatellite({ name: 'Tiangong', catalogueNumber: 48274, kind: 'spaceStations' })
const OTHER = makeSatellite({ catalogueNumber: 2 })

test('the ISS has a shape of its own and is the largest', () => {
  const [iss, tiangong, other] = [ISS, TIANGONG, OTHER].map(({ satellite }) => markOf(satellite))
  expect(iss?.shape).toBe('iss')
  expect([tiangong?.shape, other?.shape]).toEqual(['satellite', 'satellite'])
  expect(iss?.pixels).toBeGreaterThan(tiangong?.pixels ?? NaN)
  expect(tiangong?.pixels).toBeGreaterThan(other?.pixels ?? NaN)
})

test('one that is not on the Bright List is smaller, and never Visible', () => {
  const faint = makeSatellite({ isBright: false }).satellite
  expect(markOf(faint).pixels).toBeLessThan(markOf(OTHER.satellite).pixels)
  const midnight = { azimuth: 0, elevation: -30 }
  // High up, sunlit and in a dark sky, which is the best there is.
  const high = { azimuth: 0, elevation: 80 }
  expect(satelliteVisibility(OTHER.satellite, high, true, midnight)).toEqual({ isVisible: true })
  for (const sun of [-90, -30, -7, 0, 40]) {
    expect(satelliteVisibility(faint, high, true, { azimuth: 0, elevation: sun })).toEqual({
      isVisible: false,
      reason: 'not-bright',
    })
  }
})

test('the ISS is drawn last, so nothing covers it', () => {
  // The ISS is at its highest over Greenwich.
  expect(look('2026-12-29T03:16:00Z').at(-1)?.satellite.name).toBe('ISS')
})

test('labels are for space stations and the selected satellite only', () => {
  const found = [OTHER, TIANGONG, ISS]
  const names = (selected: number | null) =>
    findLabelled(found, selected).map(({ satellite }) => satellite.name)
  expect(names(null)).toEqual(['ISS', 'Tiangong'])
  expect(names(2)).toEqual(['SL-16 R/B', 'ISS', 'Tiangong'])
  expect(names(48274)).toEqual(['Tiangong', 'ISS'])
  expect(
    findLabelled(
      Array.from({ length: 20 }, () => ISS),
      null,
    ),
  ).toHaveLength(6)
})
