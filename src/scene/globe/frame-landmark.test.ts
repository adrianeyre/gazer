import { PerspectiveCamera } from 'three'
import { expect, test } from 'vitest'
import { CONTINENTS, LANDS } from '../../data/landmarks/landmarks.ts'
import { readLandMap } from '../../data/landmarks/shapes.fixture.ts'
import { LOWEST_ALTITUDE } from '../../store/globe-store.ts'
import { frameLandmark, isStillAt } from './frame-landmark.ts'
import { isBehindEarth, placeToGlobe, pointGlobeCamera } from './globe-space.ts'

const MAP = readLandMap()
const COMPUTER = { width: 1200, height: 800 }
const BESIDE_CARD = { x: 0, y: 60, width: 800, height: 680 }
const PHONE = { width: 390, height: 780 }
const ABOVE_SHEET = { x: 0, y: 100, width: 390, height: 300 }

/** Where the edges of a land are on the screen, and how much of it the Earth hides. */
function see(id: string, size: typeof PHONE, free: typeof ABOVE_SHEET) {
  const { rings } = MAP.shapes.get(id)!
  const look = frameLandmark({ rings }, size, free)!
  const camera = new PerspectiveCamera()
  pointGlobeCamera(camera, look, size)
  const points = rings.flatMap(({ line }) =>
    Array.from({ length: line.length / 2 }, (_, index) =>
      placeToGlobe({
        longitude: line[index * 2]!,
        latitude: line[index * 2 + 1]!,
        heightKm: 0,
      }),
    ),
  )
  const seen = points.filter((point) => !isBehindEarth(point, camera.position))
  const places = seen.map((point) => point.clone().project(camera))
  const xs = places.map(({ x }) => ((x + 1) / 2) * size.width)
  const ys = places.map(({ y }) => ((1 - y) / 2) * size.height)
  return {
    look,
    hidden: 1 - seen.length / points.length,
    left: Math.min(...xs),
    right: Math.max(...xs),
    top: Math.min(...ys),
    bottom: Math.max(...ys),
  }
}

test.each([
  ['a computer', COMPUTER, BESIDE_CARD],
  ['a phone', PHONE, ABOVE_SHEET],
])('every Landmark fits in what its card leaves clear, on %s', (_, size, free) => {
  const outside = [...LANDS, ...CONTINENTS].flatMap(({ id }) => {
    const { hidden, left, right, top, bottom } = see(id, size, free)
    const fits =
      left >= free.x - 1 &&
      right <= free.x + free.width + 1 &&
      top >= free.y - 1 &&
      bottom <= free.y + free.height + 1
    return fits && hidden < 0.01
      ? []
      : [`${id} ${hidden.toFixed(2)} ${left | 0}-${right | 0} ${top | 0}-${bottom | 0}`]
  })
  expect(outside).toEqual([])
})

test('a large Country fills most of the room, and a tiny one is as close as can be', () => {
  const brazil = see('BR', COMPUTER, BESIDE_CARD)
  expect((brazil.bottom - brazil.top) / BESIDE_CARD.height).toBeGreaterThan(0.6)
  expect(see('VA', COMPUTER, BESIDE_CARD).look.altitude).toBe(LOWEST_ALTITUDE)
})

test('a City is in the middle of what its card leaves clear, and no nearer than asked for', () => {
  const [longitude, latitude] = [-74.01, 40.71]
  const rings = [{ line: [longitude, latitude] }]
  const look = frameLandmark({ rings }, COMPUTER, BESIDE_CARD, 0.3)!
  expect(look.altitude).toBeCloseTo(0.3)
  const camera = new PerspectiveCamera()
  pointGlobeCamera(camera, look, COMPUTER)
  const { x, y } = placeToGlobe({ latitude, longitude, heightKm: 0 }).project(camera)
  expect(((x + 1) / 2) * COMPUTER.width).toBeCloseTo(400, 0)
  expect(((1 - y) / 2) * COMPUTER.height).toBeCloseTo(400, 0)
})

test('knows whether the globe has been moved since', () => {
  const target = { latitude: 10, longitude: 180, altitude: 0.4 }
  expect(isStillAt({ latitude: 10, longitude: -180, altitude: 0.4000001 }, target)).toBe(true)
  expect(isStillAt({ latitude: 10, longitude: 179, altitude: 0.4 }, target)).toBe(false)
  expect(isStillAt({ latitude: 10, longitude: 180, altitude: 0.5 }, target)).toBe(false)
})
