import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { unpackCoastlines } from '../src/data/earth/coastline-format.ts'
import { convertCoastlines } from './coastlines.ts'

const toGeoJson = (...geometries: unknown[]) =>
  JSON.stringify({ features: geometries.map((geometry) => ({ geometry })) })
const read = (packed: Uint8Array) => unpackCoastlines(new Uint8Array(packed).buffer)

test('keeps every line to about a kilometre, without repeats', () => {
  const packed = convertCoastlines(
    toGeoJson(
      {
        type: 'LineString',
        coordinates: [
          [-180, 10.001],
          [-179.999, 10.002],
          [-179.5, 10.5],
        ],
      },
      {
        type: 'MultiLineString',
        coordinates: [
          [
            [1, 2],
            [3, 4],
          ],
          [
            [5, 6],
            [7, -89.999],
          ],
        ],
      },
    ),
  )
  expect(read(packed)).toEqual([
    [
      { longitude: -180, latitude: 10 },
      { longitude: -179.5, latitude: 10.5 },
    ],
    [
      { longitude: 1, latitude: 2 },
      { longitude: 3, latitude: 4 },
    ],
    [
      { longitude: 5, latitude: 6 },
      { longitude: 7, latitude: -90 },
    ],
  ])
})

test('refuses a file that is not what it expects', () => {
  expect(() => convertCoastlines('{}')).toThrow('no coastlines')
  expect(() => convertCoastlines(toGeoJson({ type: 'Point', coordinates: [1, 2] }))).toThrow(
    'Point',
  )
  const outside = {
    type: 'LineString',
    coordinates: [
      [1, 2],
      [3, 400],
    ],
  }
  expect(() => convertCoastlines(toGeoJson(outside))).toThrow('not on the Earth')
})

test('a file that is cut short is refused', () => {
  const packed = convertCoastlines(
    toGeoJson({
      type: 'LineString',
      coordinates: [
        [1, 2],
        [3, 4],
      ],
    }),
  )
  expect(() => read(packed.slice(0, 6))).toThrow(RangeError)
})

test('the coastlines that ship cover the world, and pass by Dover', () => {
  const lines = read(readFileSync('src/data/earth/coastlines.bin'))
  expect(lines.length).toBeGreaterThan(1000)
  const isNearDover = lines
    .flat()
    .some(({ latitude, longitude }) => Math.hypot(latitude - 51.13, longitude - 1.33) < 0.15)
  expect(isNearDover).toBe(true)
})
