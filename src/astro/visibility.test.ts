import { describe, expect, test } from 'vitest'
import { faintestVisible, findVisibility } from './visibility.ts'

const VISIBLE = { isVisible: true }
const because = (reason: string) => ({ isVisible: false, reason })
const NIGHT = -30

function look(magnitude: number, sunElevation: number, elevation = 40) {
  return findVisibility({ kind: 'natural', elevation, magnitude }, sunElevation)
}

const SUN = -26.7
const HALF_MOON = -10
const VENUS_AT_ITS_BRIGHTEST = -4.9
const JUPITER = -2.4
const SIRIUS = -1.44
const POLARIS = 2

describe('the Sun, Moon, planets and stars', () => {
  test('at noon, only the Sun and the Moon are Visible', () => {
    expect(look(SUN, 60, 60)).toEqual(VISIBLE)
    expect(look(HALF_MOON, 60)).toEqual(VISIBLE)
    for (const magnitude of [VENUS_AT_ITS_BRIGHTEST, JUPITER, SIRIUS, POLARIS]) {
      expect(look(magnitude, 60)).toEqual(because('daylight'))
    }
  })

  test('that holds until the Sun has set', () => {
    expect(look(VENUS_AT_ITS_BRIGHTEST, 0.01)).toEqual(because('daylight'))
    expect(look(VENUS_AT_ITS_BRIGHTEST, -1)).toEqual(VISIBLE)
  })

  test('a Moon too thin and near the Sun is lost in daylight', () => {
    // As bright as at a new Moon.
    expect(look(-4, 60)).toEqual(because('daylight'))
  })

  test('they appear in order of brightness as it gets darker', () => {
    const appearsAt = [VENUS_AT_ITS_BRIGHTEST, JUPITER, SIRIUS, 1, POLARIS, 4, 6].map(
      (magnitude) => {
        for (let sun = 5; sun > -19; sun -= 0.05) {
          const found = look(magnitude, sun)
          if (found.isVisible) return sun
          expect(found).toEqual(because(sun >= 0 ? 'daylight' : 'twilight'))
        }
        return -Infinity
      },
    )
    expect(appearsAt.toSorted((a, b) => b - a)).toEqual(appearsAt)
    expect(new Set(appearsAt).size).toBe(appearsAt.length)
    expect(appearsAt.at(-1)).toBeGreaterThan(-18)
  })

  test('at night, everything the naked eye can manage is Visible', () => {
    expect(look(JUPITER, NIGHT)).toEqual(VISIBLE)
    expect(look(6.5, NIGHT)).toEqual(VISIBLE)
    // Neptune.
    expect(look(7.8, NIGHT)).toEqual(because('too-faint'))
    expect(look(7.8, 60)).toEqual(because('too-faint'))
  })

  test('nothing below the horizon is Visible', () => {
    expect(look(SUN, -1, -1)).toEqual(because('below-horizon'))
    expect(look(JUPITER, NIGHT, 0)).toEqual(because('below-horizon'))
    expect(look(JUPITER, NIGHT, 0.1)).toEqual(VISIBLE)
  })
})

test.each([
  [90, -5],
  [0, -5],
  [-1, -4.5],
  [-2, -4],
  [-4, -2],
  [-6, 1],
  [-9, 2.5],
  [-12, 4.5],
  [-15, 5.8],
  [-18, 6.5],
  [-90, 6.5],
])('with the Sun at %s degrees, the faintest magnitude that shows is %s', (sun, expected) => {
  expect(faintestVisible(sun)).toBeCloseTo(expected, 9)
})

describe('satellites', () => {
  const satellite = { kind: 'satellite', elevation: 40, isSunlit: true, isBright: true } as const

  test('are Visible when Overhead, bright, sunlit and in a dark sky', () => {
    expect(findVisibility(satellite, NIGHT)).toEqual(VISIBLE)
    expect(findVisibility(satellite, -6)).toEqual(VISIBLE)
  })

  test.each([
    ['in the Earth’s shadow', { isSunlit: false }, NIGHT, 'in-shadow'],
    ['on neither list', { isBright: false }, NIGHT, 'not-bright'],
    ['below the horizon', { elevation: -1 }, NIGHT, 'below-horizon'],
    ['up in twilight', {}, -5.9, 'twilight'],
    ['up by day', {}, 30, 'daylight'],
  ])('are not Visible when %s', (_, change, sunElevation, reason) => {
    expect(findVisibility({ ...satellite, ...change }, sunElevation)).toEqual(because(reason))
  })
})

test.each([60, -4, NIGHT])('aircraft are not marked, with the Sun at %s degrees', (sun) => {
  expect(findVisibility({ kind: 'aircraft' }, sun)).toBeNull()
})
