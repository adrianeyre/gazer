import { expect, test } from 'vitest'
import { isDay } from './daylight.ts'

const LONDON = { latitude: 51.51, longitude: -0.13 }
const LONGYEARBYEN = { latitude: 78.22, longitude: 15.64 }
const SOUTH_POLE = { latitude: -90, longitude: 0 }

const at = (time: string) => new Date(time)

// The times are those of the US Naval Observatory for London on this day: 08:06 and 15:59.
test.each([
  ['2026-12-29T08:00:00Z', false],
  ['2026-12-29T08:12:00Z', true],
  ['2026-12-29T15:53:00Z', true],
  ['2026-12-29T16:05:00Z', false],
])('London at %s: day is %s', (time, expected) => {
  expect(isDay(LONDON, at(time))).toBe(expected)
})

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'))

test('near the poles, it can be day all day, or night all day', () => {
  for (const hour of HOURS) {
    expect(isDay(LONGYEARBYEN, at(`2026-06-21T${hour}:00:00Z`))).toBe(true)
    expect(isDay(LONGYEARBYEN, at(`2026-12-21T${hour}:00:00Z`))).toBe(false)
    expect(isDay(SOUTH_POLE, at(`2026-12-21T${hour}:00:00Z`))).toBe(true)
    expect(isDay(SOUTH_POLE, at(`2026-06-21T${hour}:00:00Z`))).toBe(false)
  }
})

test('near the poles in spring, day and night still take turns', () => {
  const days = HOURS.map((hour) => isDay(LONGYEARBYEN, at(`2026-03-20T${hour}:00:00Z`)))
  expect(new Set(days).size).toBe(2)
})
