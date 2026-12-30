import { expect, test } from 'vitest'
import { findLandmark } from '../../data/landmarks/landmarks.ts'
import { readLandMap } from '../../data/landmarks/shapes.fixture.ts'
import { CONTINENTS_FROM, findNamed } from './land-names.ts'
import { pixelsPerUnit } from './globe-space.ts'
import { toRadians } from '../../astro/angles.ts'

const MAP = readLandMap()
const SIZE = { width: 1200, height: 800 }

const namesAt = (altitude: number, picked: string | null = null) =>
  findNamed(MAP, altitude, pixelsPerUnit(altitude, SIZE) * toRadians(1), picked).map(
    ({ id }) => findLandmark(id)!.name,
  )

test('from far out, only the continents are named, the largest first', () => {
  const all = [
    'Asia',
    'Africa',
    'North America',
    'South America',
    'Antarctica',
    'Europe',
    'Oceania',
  ]
  expect(namesAt(CONTINENTS_FROM).toSorted()).toEqual(all.toSorted())
  expect(namesAt(CONTINENTS_FROM)[0]).toBe('Asia')
  expect(namesAt(2.4)).toHaveLength(7)
})

test('from so far that the Earth is small, nothing is named', () => {
  expect(namesAt(20)).toEqual([])
})

test('closer in, Countries are named, the largest first, and only large ones at first', () => {
  const names = namesAt(1.5)
  expect(names.slice(0, 2)).toEqual(['Russia', 'Antarctica'])
  expect(names).toContain('France')
  expect(names).not.toContain('Europe')
  expect(names).not.toContain('Luxembourg')
})

test('close up, every Country and Territory may be named', () => {
  const names = namesAt(0.4)
  expect(names).toContain('Vatican City')
  expect(names).toContain('Greenland')
  expect(names).toHaveLength(249)
})

test('more names are wanted the closer it is', () => {
  const counts = [1.5, 1.2, 0.9, 0.6, 0.4].map((altitude) => namesAt(altitude).length)
  expect(counts).toEqual(counts.toSorted((a, b) => a - b))
})

test('what is picked out comes first, whatever its size', () => {
  expect(namesAt(1.5, 'VA')[0]).toBe('Vatican City')
  expect(namesAt(1.2, 'europe')[0]).toBe('Europe')
})
