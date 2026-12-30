import { PerspectiveCamera } from 'three'
import { describe, expect, test } from 'vitest'
import CITIES from '../../data/cities/cities.txt?raw'
import { readCities } from '../../data/cities/cities.ts'
import { boxAround, overlap } from '../boxes.ts'
import {
  CITIES_BELOW,
  findCityUnder,
  findShownCities,
  mapCities,
  markBoxes,
  placeCityNames,
  populationNeeded,
  type CityView,
} from './globe-cities.ts'
import { pointGlobeCamera } from './globe-space.ts'

const map = mapCities(readCities(CITIES))
const size = { width: 1280, height: 800 }

function look(
  latitude: number,
  longitude: number,
  altitude: number,
  changes: Partial<CityView> = {},
) {
  const camera = new PerspectiveCamera()
  pointGlobeCamera(camera, { latitude, longitude, altitude }, changes.size ?? size)
  return findShownCities(map, {
    altitude,
    camera,
    size,
    taken: [],
    most: 60,
    chosen: null,
    ...changes,
  })
}
const names = (shown: ReturnType<typeof look>) => shown.map(({ city }) => city.name)

test('the population needed falls all the way down to nothing', () => {
  const heights = [CITIES_BELOW, 1, 0.8, 0.6, 0.4, 0.2, 0.1]
  const needed = heights.map(populationNeeded)
  expect(needed).toEqual(needed.toSorted((a, b) => b - a))
  expect(needed[0]).toBeCloseTo(5_000_000, -3)
  expect(needed.at(-1)).toBe(0)
})

describe('which Cities show', () => {
  test('none from far out', () => {
    expect(look(50, 5, CITIES_BELOW + 0.01)).toEqual([])
  })

  test('Capitals and the largest Cities first, over western Europe', () => {
    const shown = look(48, 6, 1)
    expect(names(shown)).toEqual(expect.arrayContaining(['London', 'Paris', 'Berlin', 'Madrid']))
    for (const { city } of shown) {
      expect(city.isCapital || (city.population ?? 0) > 1_000_000).toBe(true)
    }
  })

  test('smaller ones on zooming in', () => {
    expect(names(look(51.5, 0, 0.6))).not.toContain('Reading')
    expect(names(look(51.5, -0.6, 0.1))).toContain('Reading')
  })

  test('Tokyo and Osaka over Japan', () => {
    expect(names(look(36, 137, 0.5))).toEqual(expect.arrayContaining(['Tokyo', 'Osaka']))
  })

  test('the small Capitals of the Pacific, on both sides of the 180 degree line', () => {
    const shown = names(look(-14, 180, 0.6))
    expect(shown).toEqual(expect.arrayContaining(['Suva', 'Apia', 'Funafuti']))
  })

  test('none on the far side of the Earth', () => {
    expect(names(look(48, 6, 1, { chosen: 2193733 }))).not.toContain('Auckland')
  })
})

test.each([1, 0.5, 0.25, 0.1])('marks and names never cover each other at %f', (altitude) => {
  const observer = boxAround(640, 400, 30, 20)
  const shown = look(51, 5, altitude, { taken: [observer] })
  expect(shown.length).toBeGreaterThan(5)
  const placed = placeCityNames(
    shown,
    shown.map(({ city }) => ({ across: city.name.length * 3.5, up: 8 })),
    [observer],
    size,
  )
  const boxes = [observer, ...markBoxes(shown), ...placed.filter((box) => box !== null)]
  for (const [index, box] of boxes.entries()) {
    expect(boxes.slice(index + 1).filter((other) => overlap(box, other))).toEqual([])
  }
})

test('the City that is picked out always shows, from any height', () => {
  const reading = 2639577
  expect(look(51.5, -0.6, 0.8, { chosen: reading })[0]?.city.name).toBe('Reading')
  expect(names(look(51.5, -0.6, 2.4, { chosen: reading }))).toEqual(['Reading'])
})

test('shows no more than it is asked for', () => {
  expect(look(50, 8, 0.2, { most: 10 })).toHaveLength(10)
})

test('is quick enough for every frame', () => {
  const start = performance.now()
  for (let turn = 0; turn < 60; turn += 1) look(50, turn / 4, 0.3)
  expect((performance.now() - start) / 60).toBeLessThan(8)
})

const at = (x: number) => ({ x, y: 0 })

describe('a tap', () => {
  const shown = look(51, 5, 0.5)
  const [first] = shown

  test('on a mark, or just beside it, means that City', () => {
    const { x = 0, y = 0 } = first?.at ?? {}
    expect(findCityUnder(shown, { x, y })).toBe(first?.city)
    expect(findCityUnder([...shown].slice(0, 1), { x: x + 12, y })).toBe(first?.city)
  })

  test('further away means none, unless the reach is longer', () => {
    const { x = 0, y = 0 } = first?.at ?? {}
    expect(findCityUnder(shown.slice(0, 1), { x: x + 20, y })).toBeNull()
    expect(findCityUnder(shown.slice(0, 1), { x: x + 20, y }, 26)).toBe(first?.city)
  })

  test('between two means the nearer', () => {
    const [a, b] = shown
    if (!a || !b) throw new Error('There should be two')
    const near = [
      { ...a, at: at(0) },
      { ...b, at: at(16) },
    ]
    expect(findCityUnder(near, at(7))).toBe(a.city)
    expect(findCityUnder(near, at(9))).toBe(b.city)
  })
})
