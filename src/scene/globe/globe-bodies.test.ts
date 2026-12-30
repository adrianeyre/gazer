import { Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { skyToEarthFixed } from '../../astro/sky-position.ts'
import { bodyToSky } from '../../astro/solar-system.ts'
import { bodiesShown, BODIES_FROM, findGlobeBodies, shrinkNear } from './globe-bodies.ts'
import { toGlobe } from './globe-space.ts'

const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const NOON = new Date('2026-12-29T12:00:00Z')
const bodies = findGlobeBodies(NOON)
const find = (name: string) => {
  const body = bodies.find((one) => one.name === name)
  if (!body) throw new Error(`No ${name}`)
  return body
}

describe('where they are around the globe', () => {
  test('the Sun, the Moon and every planet but the Earth', () => {
    expect(bodies.map(({ name }) => name).toSorted()).toEqual(
      [
        'Jupiter',
        'Mars',
        'Mercury',
        'Moon',
        'Neptune',
        'Saturn',
        'Sun',
        'Uranus',
        'Venus',
      ].toSorted(),
    )
  })

  test.each(['Sun', 'Moon', 'Jupiter'] as const)(
    '%s is where it is in the sky, seen from the ground',
    (name) => {
      const seen = toGlobe(skyToEarthFixed(bodyToSky(name, GREENWICH, NOON), GREENWICH))
      expect(find(name).at.angleTo(seen)).toBeLessThan(0.02)
    },
  )

  test('the Moon is nearest, and none is in the way of the Earth', () => {
    const [nearest] = bodies.toSorted((a, b) => a.at.length() - b.at.length())
    expect(nearest?.name).toBe('Moon')
    for (const { at, radius } of bodies) expect(at.length() - radius).toBeGreaterThan(3)
  })
})

test('they fade in as the view backs away', () => {
  expect(bodiesShown(BODIES_FROM)).toBe(0)
  expect(bodiesShown(20)).toBe(1)
})

test('one between the camera and the Earth shrinks out of the way', () => {
  const body = { ...find('Mars'), at: new Vector3(0, 0, 20), radius: 1 }
  expect(shrinkNear(body, new Vector3(0, 0, 60))).toBe(0)
  expect(shrinkNear(body, new Vector3(0, 0, 21))).toBe(0)
  expect(shrinkNear(body, new Vector3(60, 0, 0))).toBe(1)
})
