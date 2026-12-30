import {
  BackSide,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Raycaster,
  SphereGeometry,
  Vector3,
} from 'three'
import { describe, expect, test } from 'vitest'
import { toDegrees } from '../astro/angles.ts'
import { equatorialToSky, fromJ2000 } from '../astro/sky-position.ts'
import { NAMED_STARS } from '../data/catalogs/stars.ts'
import {
  DOME_DISTANCE,
  GROUND_DISTANCE,
  GROUND_SHAPE,
  LINES_DISTANCE,
  MOON_DISTANCE,
  PLANETS_DISTANCE,
  pointCamera,
  STARS_DISTANCE,
  starsToScene,
  starVector,
  SUN_DISTANCE,
  toScene,
  toScreen,
} from './scene-space.ts'

const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const SYDNEY = { latitude: -33.87, longitude: 151.2, heightKm: 0.05 }
const SIZE = { width: 800, height: 600 }

/** How far a point is from where it should be. */
const miss = (found: Vector3, expected: Vector3) => found.distanceTo(expected)

function cameraFacing(azimuth: number, elevation: number, fieldOfView = 60) {
  const camera = new PerspectiveCamera(60, SIZE.width / SIZE.height, 0.1, 1000)
  pointCamera(camera, { azimuth, elevation }, fieldOfView)
  camera.updateMatrixWorld()
  return camera
}

describe('directions in the scene', () => {
  // X is east, Y is up and -Z is north.
  test.each([
    ['north', 0, 0, [0, 0, -1]],
    ['east', 90, 0, [1, 0, 0]],
    ['south', 180, 0, [0, 0, 1]],
    ['west', 270, 0, [-1, 0, 0]],
    ['straight up', 0, 90, [0, 1, 0]],
    ['north-east, halfway up', 45, 45, [0.5, Math.SQRT1_2, -0.5]],
  ] as const)('%s', (_, azimuth, elevation, expected) => {
    expect(miss(toScene({ azimuth, elevation }), new Vector3(...expected))).toBeLessThan(1e-6)
  })

  test('a camera looks where it is pointed', () => {
    for (const [azimuth, elevation] of [
      [0, 0],
      [90, 0],
      [200, 35],
      [359, -60],
    ] as const) {
      const looking = cameraFacing(azimuth, elevation).getWorldDirection(new Vector3())
      expect(miss(looking, toScene({ azimuth, elevation }))).toBeLessThan(1e-6)
    }
  })
})

describe('places on the screen', () => {
  test('a direction in the middle of the view is in the middle of the screen', () => {
    const middle = toScreen({ azimuth: 120, elevation: 10 }, cameraFacing(120, 10), SIZE)
    expect(middle?.x).toBeCloseTo(400)
    expect(middle?.y).toBeCloseTo(300)
  })

  test('facing north, east is to the right and up is towards the top', () => {
    const northEast = toScreen({ azimuth: 10, elevation: 10 }, cameraFacing(0, 0), SIZE)
    expect(northEast?.x).toBeGreaterThan(400)
    expect(northEast?.y).toBeLessThan(300)
  })

  test('zooming in moves things away from the middle, then out of view', () => {
    const target = { azimuth: 10, elevation: 0 }
    const wide = toScreen(target, cameraFacing(0, 0, 90), SIZE)
    const narrow = toScreen(target, cameraFacing(0, 0, 30), SIZE)
    expect(narrow?.x).toBeGreaterThan(wide?.x ?? Infinity)
    expect(toScreen(target, cameraFacing(0, 0, 10), SIZE)).toBeNull()
  })

  test('nothing behind the view is on the screen', () => {
    expect(toScreen({ azimuth: 180, elevation: 0 }, cameraFacing(0, 0), SIZE)).toBeNull()
  })
})

describe('the ground', () => {
  const ground = new Mesh(
    new SphereGeometry(...GROUND_SHAPE),
    new MeshBasicMaterial({ side: BackSide }),
  )
  const isHidden = (azimuth: number, elevation: number) =>
    new Raycaster(
      new Vector3(),
      toScene({ azimuth, elevation }),
      0,
      STARS_DISTANCE,
    ).intersectObject(ground).length > 0

  test('hides everything below the horizon and nothing above it', () => {
    for (let azimuth = 1; azimuth < 360; azimuth += 7) {
      for (const elevation of [0.01, 1, 45, 89]) expect(isHidden(azimuth, elevation)).toBe(false)
      for (const elevation of [-0.01, -1, -45, -89]) expect(isHidden(azimuth, elevation)).toBe(true)
    }
  })

  test('is nearer than every Sky Object, and further than the grid', () => {
    const nearestFirst = [
      LINES_DISTANCE,
      GROUND_DISTANCE,
      PLANETS_DISTANCE,
      MOON_DISTANCE,
      SUN_DISTANCE,
      STARS_DISTANCE,
      DOME_DISTANCE,
    ]
    expect(nearestFirst.toSorted((a, b) => a - b)).toEqual(nearestFirst)
  })
})

test('one turn puts every star where it belongs', () => {
  for (const place of [GREENWICH, SYDNEY]) {
    for (const time of [new Date('1901-03-20T18:00:00Z'), new Date('2099-10-23T16:00:00Z')]) {
      const turn = starsToScene(place, time)
      for (const star of NAMED_STARS) {
        const expected = toScene(equatorialToSky(fromJ2000(star, time), place, time))
        expect(miss(starVector(star).applyMatrix4(turn), expected)).toBeLessThan(1e-6)
      }
    }
  }
})

const starInScene = (name: string, place: typeof SYDNEY, time: Date) => {
  const star = NAMED_STARS.find((named) => named.name === name)
  if (!star) throw new Error(`No ${name}`)
  return starVector(star).applyMatrix4(starsToScene(place, time))
}

// From astropy 8.0.3 (https://www.astropy.org), without refraction.
test.each([
  ['Sirius', 'Greenwich', GREENWICH, '2026-12-29T22:00:00Z', 146.94, 15.873],
  ['Betelgeuse', 'Greenwich', GREENWICH, '2026-12-29T22:00:00Z', 151.37, 42.711],
  ['Polaris', 'Greenwich', GREENWICH, '2026-12-29T22:00:00Z', 359.636, 52.053],
  ['Sirius', 'Sydney', SYDNEY, '2026-12-29T13:00:00Z', 46.672, 66.823],
  ['Betelgeuse', 'Sydney', SYDNEY, '2026-12-29T13:00:00Z', 7.436, 48.451],
  ['Polaris', 'Sydney', SYDNEY, '2026-12-29T13:00:00Z', 359.554, -33.376],
])('%s is in the right place from %s', (name, _, place, time, azimuth, elevation) => {
  const found = starInScene(name, place, new Date(time))
  expect(toDegrees(found.angleTo(toScene({ azimuth, elevation })))).toBeLessThan(0.03)
})

/** How far a star has moved after some hours, in degrees. */
function moved(name: string, hours: number): number {
  const at = (hour: number) =>
    starInScene(name, GREENWICH, new Date(Date.UTC(2026, 11, 29, 0) + hour * 3_600_000))
  return toDegrees(at(hours).angleTo(at(0)))
}

test('Polaris stays still while the rest of the sky turns', () => {
  for (let hour = 1; hour <= 24; hour += 1) {
    // It is 0.6 degrees from the pole, so it goes round a circle twice as wide as that.
    expect(moved('Polaris', hour)).toBeLessThan(1.3)
  }
  expect(moved('Betelgeuse', 12)).toBeGreaterThan(150)
})
