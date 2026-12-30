import { describe, expect, test } from 'vitest'
import { toDegrees, toRadians, wrapDegrees } from './angles.ts'
import { moonLitFraction, sunFromMoon } from './moon.ts'
import { angleBetween, type SkyDirection } from './sky-position.ts'
import { bodyToSky } from './solar-system.ts'

const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const SYDNEY = { latitude: -33.8688, longitude: 151.2093, heightKm: 0 }
const CAPE_TOWN = { latitude: -33.9249, longitude: 18.4241, heightKm: 0 }
const DALLAS = { latitude: 32.7767, longitude: -96.797, heightKm: 0 }

/*
 * NASA JPL Horizons, read on 2026-12-29: the part of the Moon's face that is lit, in percent, and
 * the angle from celestial north, through east, of the way from the Sun to the Moon. The lit side is
 * opposite that.
 */
const HORIZONS = [
  ['a waxing crescent from Greenwich', GREENWICH, '2026-03-21T19:00:00Z', 9.45285, 64.756],
  ['a waxing crescent from Sydney', SYDNEY, '2026-12-12T10:00:00Z', 9.60274, 81.346],
  ['first quarter from Greenwich', GREENWICH, '2026-12-17T18:00:00Z', 55.1656, 66.801],
  ['first quarter from Sydney', SYDNEY, '2026-12-17T10:00:00Z', 51.82071, 66.704],
  ['last quarter from Cape Town', CAPE_TOWN, '2026-12-31T03:00:00Z', 46.49821, 292.786],
] as const

function moonAt(place: typeof GREENWICH, time: string) {
  const date = new Date(time)
  const moon = bodyToSky('Moon', place, date)
  const sun = bodyToSky('Sun', place, date)
  return { moon, sun, litPercent: 100 * moonLitFraction(moon, sun) }
}

/**
 * Which edge of the Moon is lit, looking at it with the top of the sky upwards: 0 is the top edge
 * and 90 the right.
 */
function litEdge(moon: SkyDirection, sunlight: SkyDirection): number {
  const around = toRadians(sunlight.azimuth - moon.azimuth)
  const up = toRadians(sunlight.elevation)
  const elevation = toRadians(moon.elevation)
  const right = Math.cos(up) * Math.sin(around)
  const top =
    Math.sin(up) * Math.cos(elevation) - Math.cos(up) * Math.sin(elevation) * Math.cos(around)
  return wrapDegrees(toDegrees(Math.atan2(right, top)))
}

/** How far celestial north is to the left of straight up, where the Moon is. */
function northTilt(moon: SkyDirection, observerLatitude: number): number {
  const azimuth = toRadians(moon.azimuth)
  const elevation = toRadians(moon.elevation)
  const latitude = toRadians(observerLatitude)
  return toDegrees(
    Math.atan2(
      Math.sin(azimuth) * Math.cos(latitude),
      Math.sin(latitude) * Math.cos(elevation) -
        Math.cos(latitude) * Math.sin(elevation) * Math.cos(azimuth),
    ),
  )
}

describe.each(HORIZONS)('%s', (_, place, time, litPercent, awayFromSun) => {
  const { moon, sun, litPercent: found } = moonAt(place, time)

  test('has as much of its face lit as JPL Horizons says', () => {
    expect(Math.abs(found - litPercent)).toBeLessThan(0.2)
  })

  test('is lit on the side JPL Horizons says, at the same tilt', () => {
    // East is to the left when north is up, so angles through east run the other way.
    const expected = wrapDegrees(-(awayFromSun + 180 + northTilt(moon, place.latitude)))
    const difference = wrapDegrees(litEdge(moon, sunFromMoon(moon, sun)) - expected + 180) - 180
    expect(Math.abs(difference)).toBeLessThan(0.5)
  })
})

test('the first quarter is lit on the right in the north and on the left in the south', () => {
  const north = moonAt(GREENWICH, '2026-12-17T18:00:00Z')
  const south = moonAt(SYDNEY, '2026-12-17T10:00:00Z')
  const northEdge = litEdge(north.moon, sunFromMoon(north.moon, north.sun))
  const southEdge = litEdge(south.moon, sunFromMoon(south.moon, south.sun))
  expect(northEdge).toBeGreaterThan(45)
  expect(northEdge).toBeLessThan(135)
  expect(southEdge).toBeGreaterThan(225)
  expect(southEdge).toBeLessThan(315)
})

test('the full Moon of 24 December 2026 is lit from behind the Observer', () => {
  const { moon, sun, litPercent } = moonAt(GREENWICH, '2026-12-24T01:28:00Z')
  expect(litPercent).toBeCloseTo(99.90978, 1)
  expect(angleBetween(moon, sunFromMoon(moon, sun))).toBeGreaterThan(175)
})

test.each([
  ['9 December 2026', SYDNEY, '2026-12-09T01:00:00Z', 0.15337],
  // Totality of a solar eclipse.
  ['8 April 2024', DALLAS, '2024-04-08T18:42:00Z', 0],
])('the new Moon of %s is lit from behind', (_, place, time, expected) => {
  const { moon, sun, litPercent } = moonAt(place, time)
  expect(Math.abs(litPercent - expected)).toBeLessThan(0.1)
  expect(angleBetween(moon, sunFromMoon(moon, sun))).toBeLessThan(6)
})

test('in a total eclipse, the Moon covers the Sun', () => {
  const { moon, sun } = moonAt(DALLAS, '2024-04-08T18:42:00Z')
  expect(angleBetween(moon, sun)).toBeLessThan(0.02)
})
