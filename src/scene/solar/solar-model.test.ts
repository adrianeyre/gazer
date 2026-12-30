import { describe, expect, test } from 'vitest'
import { SOLAR_BODIES } from '../../astro/orbits.ts'
import { findModel, RADIUS_KM } from './solar-model.ts'

const PLANETS = [
  'Mercury',
  'Venus',
  'Earth',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
] as const
/** Some moments through one turn of Saturn, so that the planets meet in many ways. */
const TIMES = Array.from({ length: 60 }, (_, index) => new Date(Date.UTC(1995, index * 6 + 1, 7)))

/** The names of the bodies, the smallest first. */
const bySize = (sizeOf: (name: (typeof SOLAR_BODIES)[number]) => number) =>
  SOLAR_BODIES.toSorted((a, b) => sizeOf(a) - sizeOf(b))

describe('the readable scale', () => {
  test.each([0, 25, 59])('keeps everything apart (%i)', (index) => {
    const model = findModel(TIMES[index] ?? new Date(0), 0)
    // From one planet's orbit to the next, whenever they pass, leaving room for the Moon.
    const reach = PLANETS.map((name) => {
      const distances = model[name].path.map((point) => point.length())
      const around = name === 'Earth' ? 0.2 : model[name].radius
      return { from: Math.min(...distances) - around, to: Math.max(...distances) + around }
    })
    expect(reach[0]?.from).toBeGreaterThan(model.Sun.radius)
    reach
      .slice(1)
      .forEach(({ from }, before) => expect(from).toBeGreaterThan(reach[before]?.to ?? 0))
  })

  test('keeps the Moon clear of the Earth and of Venus and Mars', () => {
    for (const time of TIMES) {
      const { Earth, Moon, Venus, Mars } = findModel(time, 0)
      expect(Moon.at.distanceTo(Earth.at)).toBeGreaterThan(Earth.radius + Moon.radius)
      for (const other of [Venus, Mars]) {
        expect(Moon.at.distanceTo(other.at)).toBeGreaterThan(other.radius + Moon.radius)
      }
    }
  })

  test('still draws larger things larger', () => {
    const model = findModel(new Date('2026-12-29T12:00:00Z'), 0)
    expect(bySize((name) => model[name].radius)).toEqual(bySize((name) => RADIUS_KM[name]))
  })
})

describe('the true scale', () => {
  test('has every size and distance in proportion', () => {
    const { Sun, Earth, Moon, Neptune, Jupiter } = findModel(new Date('2026-12-29T12:00:00Z'), 1)
    const kmPerUnit = 695_700 / Sun.radius
    expect(Jupiter.radius * kmPerUnit).toBeCloseTo(71_492, 3)
    // JPL Horizons, in kilometres.
    const au = 149_597_870.7
    expect((Earth.at.length() * kmPerUnit) / (0.983383 * au)).toBeCloseTo(1, 3)
    expect((Neptune.at.length() * kmPerUnit) / (29.875942 * au)).toBeCloseTo(1, 3)
    const moon = Moon.at.distanceTo(Earth.at) * kmPerUnit
    expect(moon).toBeGreaterThan(356_000)
    expect(moon).toBeLessThan(407_000)
  })
})

test.each([0, 0.5, 1])(
  'orbits go through what is on them, at %d of the way between scales',
  (amount) => {
    const model = findModel(new Date('2026-12-29T12:00:00Z'), amount)
    for (const name of SOLAR_BODIES) {
      if (name === 'Sun') continue
      const { at, path } = model[name]
      expect(path[0]?.distanceTo(at)).toBeLessThan(1e-12)
    }
  },
)

test('the planets go round anticlockwise, seen from the north', () => {
  const [before, after] = ['2026-12-01', '2026-12-11'].map((day) => findModel(new Date(day), 0))
  for (const name of PLANETS) {
    const from = before?.[name].at.clone()
    const to = after?.[name].at
    expect(from && to && from.cross(to).y).toBeGreaterThan(0)
  }
})
