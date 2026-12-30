import { describe, expect, test } from 'vitest'
import { angleBetween } from '../astro/sky-position.ts'
import { EARLIEST_TIME, LATEST_TIME } from '../astro/clock.ts'
import { discRadii, findBodies, markerSize } from './sky-bodies.ts'

const SYDNEY = { latitude: -33.8688, longitude: 151.2093, heightKm: 0 }
const DALLAS = { latitude: 32.7767, longitude: -96.797, heightKm: 0 }
const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }

test('at midday on 21 June 2026, Jupiter is Overhead at Greenwich but not Visible', () => {
  const { Sun, Moon, Jupiter, Venus } = findBodies(GREENWICH, new Date('2026-06-21T12:00:00Z'))
  expect(Jupiter.position.elevation).toBeGreaterThan(50)
  expect(Jupiter.visibility).toEqual({ isVisible: false, reason: 'daylight' })
  expect(Venus.visibility).toEqual({ isVisible: false, reason: 'daylight' })
  expect(Sun.visibility).toEqual({ isVisible: true })
  expect(Moon.visibility).toEqual({ isVisible: true })
})

test('on the polar night of 18 January 2024, Jupiter and Saturn are Visible from Tromsø', () => {
  const place = { latitude: 69.6492, longitude: 18.9553, heightKm: 0 }
  const { Sun, Jupiter, Saturn } = findBodies(place, new Date('2024-01-18T17:00:00Z'))
  expect(Jupiter.visibility).toEqual({ isVisible: true })
  expect(Saturn.visibility).toEqual({ isVisible: true })
  expect(Sun.visibility).toEqual({ isVisible: false, reason: 'below-horizon' })
})

test('Uranus is Visible in a dark sky, and Neptune never is', () => {
  // The bottom of a moonless night, with both high up.
  const dark = findBodies(SYDNEY, new Date('2026-08-14T18:30:00Z'))
  expect(dark.Uranus.position.elevation).toBeGreaterThan(20)
  expect(dark.Uranus.visibility).toEqual({ isVisible: true })
  expect(dark.Neptune.position.elevation).toBeGreaterThan(20)
  expect(dark.Neptune.visibility).toEqual({ isVisible: false, reason: 'too-faint' })

  // Both are followed over the whole range of the clock, in steps that reach every time of day.
  const step = 40.37 * 24 * 60 * 60 * 1000
  for (let time = EARLIEST_TIME; time <= LATEST_TIME; time += step) {
    const { Neptune } = findBodies(SYDNEY, new Date(time))
    expect(Neptune.magnitude).toBeGreaterThan(7)
    expect(Neptune.visibility.isVisible).toBe(false)
  }
})

function radii(place: typeof SYDNEY, time: string, degreesPerPixel: number) {
  const { Sun, Moon } = findBodies(place, new Date(time))
  const found = discRadii(Sun.position, Moon.position, degreesPerPixel)
  return { ...found, apart: angleBetween(Sun.position, Moon.position) }
}

describe('the size of the Sun and the Moon', () => {
  test('is true to life when zoomed in', () => {
    const { sun, moon } = radii(GREENWICH, '2026-12-17T12:00:00Z', 0.001)
    expect(sun).toBeCloseTo(0.271, 2)
    expect(moon).toBeCloseTo(0.26, 2)
  })

  test('is large enough to see at a wide view', () => {
    const { sun, moon } = radii(GREENWICH, '2026-12-17T12:00:00Z', 60 / 800)
    expect(sun / (60 / 800)).toBeCloseTo(16)
    expect(moon / (60 / 800)).toBeCloseTo(16)
  })

  test('never makes a new Moon that misses the Sun look like an eclipse', () => {
    const { sun, moon, apart } = radii(SYDNEY, '2026-12-09T01:00:00Z', 90 / 300)
    expect(sun + moon).toBeLessThanOrEqual(apart + 1e-9)
  })

  test('lets the Moon cover the Sun in a real total eclipse', () => {
    const { sun, moon, apart } = radii(DALLAS, '2024-04-08T18:42:00Z', 60 / 800)
    expect(moon).toBeGreaterThan(sun + apart)
  })
})

describe('markers', () => {
  const visible = { isVisible: true } as const
  const hidden = { isVisible: false, reason: 'daylight' } as const

  test('are larger for brighter planets', () => {
    const venus = markerSize({ name: 'Venus', magnitude: -4.5, visibility: visible }, 16)
    const mars = markerSize({ name: 'Mars', magnitude: 1.2, visibility: visible }, 16)
    expect(venus).toBeGreaterThan(mars)
  })

  test('ring the Moon only when it is not Visible', () => {
    expect(markerSize({ name: 'Moon', magnitude: -10, visibility: visible }, 16)).toBe(0)
    expect(markerSize({ name: 'Moon', magnitude: -4, visibility: hidden }, 16)).toBeGreaterThan(32)
  })
})
