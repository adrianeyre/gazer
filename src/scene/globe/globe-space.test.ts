import { PerspectiveCamera, Vector3 } from 'three'
import { expect, test } from 'vitest'
import { vectorToScreen } from '../scene-space.ts'
import { makeEarthShape } from './earth-shape.ts'
import {
  isBehindEarth,
  lookFor,
  pixelsPerUnit,
  placeToGlobe,
  pointGlobeCamera,
} from './globe-space.ts'

const LONDON = { latitude: 51.5, longitude: 0, heightKm: 0 }
const SIZES = [
  { width: 1200, height: 800 },
  { width: 390, height: 844 },
]

function lookingAt(place = LONDON, altitude = 2.4, size = { width: 1200, height: 800 }) {
  const camera = new PerspectiveCamera()
  pointGlobeCamera(camera, { ...lookFor(placeToGlobe(place)), altitude }, size)
  return camera
}

test('north is up and east is to the right', () => {
  const size = { width: 1200, height: 800 }
  const camera = lookingAt()
  const at = (latitude: number, longitude: number) =>
    vectorToScreen(placeToGlobe({ latitude, longitude, heightKm: 0 }), camera, size)
  const middle = at(51.5, 0)
  expect(middle?.x).toBeCloseTo(600)
  expect(middle?.y).toBeCloseTo(400)
  expect(at(55, 0)?.y).toBeLessThan(400)
  expect(at(51.5, 5)?.x).toBeGreaterThan(600)
})

test.each([90, -90])('a place at %d degrees can be looked at from straight above', (latitude) => {
  const camera = lookingAt({ latitude, longitude: 0, heightKm: 0 })
  const at = vectorToScreen(placeToGlobe({ latitude, longitude: 0, heightKm: 0 }), camera, {
    width: 100,
    height: 100,
  })
  expect(at?.x).toBeCloseTo(50)
  expect(at?.y).toBeCloseTo(50)
})

test.each(SIZES)('the whole Earth fits at first on a screen of $width by $height', (size) => {
  const camera = lookingAt(LONDON, 2.4, size)
  // The furthest that can be seen from here is this far round from the middle.
  const edge = Math.acos(1 / 3.4)
  const axis = camera.position.clone().normalize()
  for (const across of [new Vector3(1, 0, 0), new Vector3(0, 1, 0).cross(axis).cross(axis)]) {
    const point = axis.clone().multiplyScalar(Math.cos(edge))
    point.addScaledVector(across.normalize(), Math.sin(edge))
    expect(vectorToScreen(point, camera, size)).not.toBeNull()
  }
})

test.each(SIZES)('sizes in the middle of $width by $height are right', (size) => {
  const camera = lookingAt(LONDON, 0.5, size)
  const near = vectorToScreen(placeToGlobe({ ...LONDON, longitude: 0.1 }), camera, size)
  const apart = placeToGlobe(LONDON).distanceTo(placeToGlobe({ ...LONDON, longitude: 0.1 }))
  expect((near?.x ?? 0) - size.width / 2).toBeCloseTo(apart * pixelsPerUnit(0.5, size), 1)
})

test('the Earth hides what is behind it, and nothing else', () => {
  const { position } = lookingAt()
  const isHidden = (latitude: number, longitude: number, heightKm = 0) =>
    isBehindEarth(placeToGlobe({ latitude, longitude, heightKm }), position)
  expect(isHidden(51.5, 0)).toBe(false)
  expect(isHidden(51.5, 0, -0.4)).toBe(false)
  expect(isHidden(0, 0)).toBe(false)
  expect(isHidden(-51.5, 180)).toBe(true)
  expect(isHidden(-51.5, 180, 400)).toBe(true)
  expect(isHidden(-40, 0)).toBe(true)
  // Beside the Earth, a satellite far out can be seen past its edge.
  expect(isHidden(-40, 0, 36_000)).toBe(false)
})

const place = (latitude: number, longitude: number) =>
  placeToGlobe({ latitude, longitude, heightKm: 0 })

test('the map is fixed to the right places', () => {
  const { positions, normals, uvs, indices } = makeEarthShape(36, 18)
  const find = (u: number, v: number) => {
    for (let index = 0; index < uvs.length / 2; index += 1) {
      if (
        Math.abs((uvs[index * 2] ?? 9) - u) < 1e-6 &&
        Math.abs((uvs[index * 2 + 1] ?? 9) - v) < 1e-6
      ) {
        return new Vector3().fromArray(positions, index * 3)
      }
    }
    throw new Error('No such point')
  }
  // The middle of the map is 0, 0. A quarter of the way across it is 90 degrees west.
  expect(find(0.5, 0.5).distanceTo(place(0, 0))).toBeLessThan(1e-6)
  expect(find(0.25, 0.5).distanceTo(place(0, -90))).toBeLessThan(1e-6)
  expect(find(0.5, 1).distanceTo(place(90, 0))).toBeLessThan(1e-6)

  // Every triangle faces outwards, or it would not be drawn. Those at the poles have no area.
  for (let index = 0; index < indices.length; index += 3) {
    const [a, b, c] = [0, 1, 2].map((corner) =>
      new Vector3().fromArray(positions, (indices[index + corner] ?? 0) * 3),
    )
    if (!a || !b || !c) throw new Error('No triangle')
    const outward = b.clone().sub(a).cross(c.clone().sub(a))
    expect(outward.dot(a)).toBeGreaterThan(-1e-9)
  }
  expect(normals).toHaveLength(positions.length)
})
