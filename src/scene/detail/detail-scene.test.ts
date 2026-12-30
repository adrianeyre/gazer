import { Vector3 } from 'three'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { SOLAR_BODIES } from '../../astro/orbits.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { ISS } from '../../store/detail-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { findSatellite } from '../../store/satellite-store.ts'
import { showStations } from '../../store/satellites.fixture.ts'
import { lightBody, makeUniforms } from './BodyModel.tsx'
import { chooseTier, overlayUrls, surfaceUrls } from './detail-files.ts'
import { findDetailScene, findFirstLook, type SpaceObject } from './detail-scene.ts'

const NOW = Date.parse('2026-12-29T18:00:00Z')
const TIME = new Date(NOW)
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }

const toObject = (name: (typeof SOLAR_BODIES)[number]): SpaceObject =>
  name === 'Earth' ? { kind: 'earth' } : { kind: 'body', name }

/** Which way the camera is from the object. */
function cameraAt(object: SpaceObject) {
  const scene = findDetailScene(object, GREENWICH, TIME)
  const { azimuth, elevation } = findFirstLook(object, scene).look
  const [across, up] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180]
  return {
    scene,
    camera: new Vector3(
      Math.sin(across) * Math.cos(up),
      Math.sin(up),
      Math.cos(across) * Math.cos(up),
    ),
  }
}

test('the Moon is seen from the Earth at first, with its near side towards the camera', () => {
  const { scene, camera } = cameraAt(toObject('Moon'))
  const middle = new Vector3(1, 0, 0).applyQuaternion(scene.turn)
  // The Moon rocks by up to about 8 degrees each way, so its middle is never far off.
  expect(middle.angleTo(camera) * (180 / Math.PI)).toBeLessThan(10)
})

test('as much of the Moon is lit as in the sky', () => {
  const { scene, camera } = cameraAt(toObject('Moon'))
  const lit = (1 + camera.dot(scene.sunlight)) / 2
  // From the middles of the two faces in JPL Horizons, it is 61.1% from the middle of the Earth. The
  // edge of the Earth sees the Moon from up to a degree away from that.
  expect(Math.abs(lit - 0.611)).toBeLessThan(0.01)
})

test.each(SOLAR_BODIES)('at least half of what shows of %s is in sunlight', (name) => {
  const { scene, camera } = cameraAt(toObject(name))
  expect(scene.sunlight.length()).toBeCloseTo(1)
  expect(camera.dot(scene.sunlight)).toBeGreaterThan(-0.01)
})

describe('the ISS', () => {
  let stop: () => void
  beforeEach(async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    useObserverStore.setState({ place: GREENWICH })
    useClockStore.getState().returnToLive()
    stop = await showStations(NOW)
    findSatellite(ISS.catalogueNumber, GREENWICH, TIME)
    await Promise.resolve()
  })
  afterEach(() => {
    stop()
    useObserverStore.setState({ place: null })
    vi.useRealTimers()
  })

  test('is lit from where the Sun is for it', () => {
    const { sunlight, stars, earth, isSunlit } = findDetailScene(ISS, GREENWICH, TIME)
    expect(sunlight.length()).toBeCloseTo(1)
    expect(stars.length()).toBeCloseTo(1)
    expect(earth).toBeNull()
    expect(isSunlit).toBe(findSatellite(ISS.catalogueNumber, GREENWICH, TIME)?.isSunlit)
    // Its own Y is away from the Earth. From that height, the Sun sets when it is 20 degrees down.
    expect(isSunlit).toBe(sunlight.y > -Math.sin((20 * Math.PI) / 180))
  })

  test('is over an Earth that has the Sun just as high, and is as far below as it really is', () => {
    const scene = findDetailScene(ISS, GREENWICH, TIME)
    const uniforms = makeUniforms('Earth', true)
    lightBody(uniforms, scene, new Vector3(0, 0, 3))
    const [eye, sunlight] = [uniforms.eye.value, uniforms.sunlight.value]
    expect(eye.clone().normalize().dot(sunlight)).toBeCloseTo(scene.sunlight.y, 5)
    // About 420 km up.
    expect(eye.length()).toBeGreaterThan(1.06)
    expect(eye.length()).toBeLessThan(1.07)
    // Its latitude is never more than the tilt of its orbit.
    expect(Math.abs(Math.asin(eye.y / eye.length())) * (180 / Math.PI)).toBeLessThan(52)
  })

  test('is lit from a good side when nobody knows where it is', () => {
    const { isSunlit, sunlight } = findDetailScene(ISS, null, TIME)
    expect(isSunlit).toBe(true)
    expect(sunlight.y).toBeGreaterThan(0)
  })
})

describe('how sharp the pictures are', () => {
  const computer = { maxTextureSize: 16_384, memory: 8, hasMouse: true, isSaving: false }

  test('depends on what the device can take', () => {
    expect(chooseTier(computer)).toBe('large')
    expect(chooseTier({ ...computer, maxTextureSize: 4096 })).toBe('medium')
    expect(chooseTier({ ...computer, maxTextureSize: 2048 })).toBe('small')
    expect(chooseTier({ ...computer, memory: 4 })).toBe('medium')
    expect(chooseTier({ ...computer, memory: 2 })).toBe('small')
    // Safari never says how much memory there is.
    expect(chooseTier({ ...computer, memory: undefined })).toBe('large')
    expect(chooseTier({ ...computer, memory: undefined, hasMouse: false })).toBe('medium')
  })

  test('is the least for anyone who is saving data or the battery', () => {
    expect(chooseTier({ ...computer, isSaving: true })).toBe('small')
  })

  test('a small picture always comes first, and a sharper one follows where there is any', () => {
    expect(surfaceUrls('Moon', 'large').first).toMatch(/moon-2k/)
    expect(surfaceUrls('Moon', 'large').best).toMatch(/moon-8k/)
    expect(surfaceUrls('Moon', 'medium').best).toMatch(/moon-4k/)
    expect(surfaceUrls('Moon', 'small').best).toBeNull()
    expect(surfaceUrls('Jupiter', 'large').best).toMatch(/jupiter-4k/)
    expect(surfaceUrls('Uranus', 'large').best).toBeNull()
  })

  test('only the Earth has clouds and lights at night, and a small device goes without relief', () => {
    expect(overlayUrls('Earth', 'medium')).toMatchObject({
      clouds: expect.stringMatching(/clouds/),
      night: expect.stringMatching(/night-4k/),
    })
    expect(overlayUrls('Mars', 'medium')).toMatchObject({
      relief: expect.stringMatching(/mars-relief/),
      clouds: null,
      night: null,
    })
    expect(overlayUrls('Mars', 'small').relief).toBeNull()
  })
})
