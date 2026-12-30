import { expect, test } from 'vitest'
import type { Position } from '../../astro/place.ts'
import { COUNTRIES } from '../../data/landmarks/landmarks.ts'
import { readLandMap } from '../../data/landmarks/shapes.fixture.ts'
import { LOWEST_ALTITUDE } from '../../store/globe-store.ts'
import { REACH } from '../pick.ts'
import { vectorToScreen } from '../scene-space.ts'
import { PerspectiveCamera } from 'three'
import { placeToGlobe, pointGlobeCamera, type GlobeLook } from './globe-space.ts'
import { findLandmark, placeUnder } from './land-pick.ts'

const MAP = readLandMap()
const PHONE = { width: 390, height: 700 }
const MIDDLE = { x: 195, y: 350 }

const pickAt = (latitude: number, longitude: number, altitude = 0.5, reach = REACH) =>
  findLandmark(MAP, MIDDLE, { latitude, longitude, altitude }, PHONE, reach)

const screenOf = (place: Position, look: GlobeLook) => {
  const camera = new PerspectiveCamera()
  pointGlobeCamera(camera, look, PHONE)
  return vectorToScreen(placeToGlobe({ ...place, heightKm: 0 }), camera, PHONE)!
}

test.each([
  [51.5, 0],
  [-33.9, 151.2],
  [65, -179],
  [0, 0],
  [78, 15],
])('a point of the view leads back to the place there: %d, %d', (latitude, longitude) => {
  const look = { latitude: latitude - 4, longitude: longitude + 5, altitude: 0.5 }
  const place = placeUnder(screenOf({ latitude, longitude }, look), look, PHONE)!
  expect(place.latitude).toBeCloseTo(latitude, 3)
  expect(Math.cos(((place.longitude - longitude) * Math.PI) / 180)).toBeCloseTo(1, 6)
})

test('space beside the Earth is no place', () => {
  expect(placeUnder({ x: 2, y: 2 }, { latitude: 0, longitude: 0, altitude: 4 }, PHONE)).toBeNull()
})

test('a tap picks out a Country close up, and its continent from far out', () => {
  expect(pickAt(47, 2)).toBe('FR')
  expect(pickAt(47, 2, 2.4)).toBe('europe')
  expect(pickAt(64, 100, 2.4)).toBe('asia')
  expect(pickAt(-80, 60)).toBe('antarctica')
  expect(pickAt(-80, 60, 2.4)).toBe('antarctica')
  expect(pickAt(-90, 0)).toBe('antarctica')
  expect(pickAt(-90, -8, 2.4)).toBe('antarctica')
  expect(pickAt(72, -40)).toBe('GL')
})

test('the open sea is nothing, close up and from far out', () => {
  expect(pickAt(40, -40)).toBeNull()
  expect(pickAt(40, -40, 2.4)).toBeNull()
  expect(pickAt(56, 3)).toBeNull()
  // Just off a large Country is still the sea.
  expect(pickAt(46, -3.5)).toBeNull()
})

test('a small island Country can be picked from the sea beside it', () => {
  expect(pickAt(-0.52, 167.6, 0.3)).toBe('NR')
  expect(pickAt(35.9, 14.7, 0.3)).toBe('MT')
  expect(pickAt(-3, 167.6, 0.3)).toBeNull()
})

test.each([
  ['LS', -29.6, 28.3],
  ['SM', 43.94, 12.46],
  ['VA', 41.903, 12.453],
  ['MC', 43.74, 7.42],
])('%s is picked and not the land around it', (id, latitude, longitude) => {
  expect(pickAt(latitude, longitude, LOWEST_ALTITUDE)).toBe(id)
})

test('every Country can be picked by touch at some zoom, a finger’s width from its middle', () => {
  const missed = COUNTRIES.filter(({ id }) => {
    const { label } = MAP.shapes.get(id)!
    const look = { ...label, altitude: LOWEST_ALTITUDE }
    // Seven pixels away: about as well as a finger aims.
    const tap = { x: MIDDLE.x + 5, y: MIDDLE.y + 5 }
    return findLandmark(MAP, tap, look, PHONE, REACH) !== id
  })
  expect(missed.map(({ name }) => name)).toEqual([])
})

test('a small land takes only a little of a large one beside it', () => {
  expect(pickAt(41.9, 12.45, 0.4)).toBe('VA')
  // About 45 km away.
  expect(pickAt(42.3, 12.6, 0.4)).toBe('IT')
  // Palestine is not tiny next to Israel, and Israel is what is under the tap.
  expect(pickAt(32.05, 34.85, 0.4)).toBe('IL')
  expect(pickAt(14.6, -15, 0.6)).toBe('SN')
})

test('both sides of the 180 degree line are the same land', () => {
  expect(pickAt(67, 178)).toBe('RU')
  expect(pickAt(67, -178)).toBe('RU')
  expect(pickAt(-16.8, 179.99, 0.3)).toBe('FJ')
  expect(pickAt(-16.8, -179.99, 0.3)).toBe('FJ')
})

test('Enter reaches further', () => {
  expect(pickAt(-0.52, 165.9, 0.3)).toBeNull()
  expect(pickAt(-0.52, 165.9, 0.3, 60)).toBe('NR')
})
