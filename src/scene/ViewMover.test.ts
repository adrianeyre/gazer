import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { updateTracks } from '../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../data/aircraft/aircraft.fixture.ts'
import { useAimStore } from '../store/aim-store.ts'
import { useAircraftStore } from '../store/aircraft-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { usePhoneStore } from '../store/phone-store.ts'
import { ISS, showStations, whenIss } from '../store/satellites.fixture.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { locate } from './locate.ts'
import type { SkyObject } from './sky-object.ts'
import { moveView } from './ViewMover.tsx'

const NOW = new Date('2026-12-29T12:00:00Z').getTime()
const DAY = 86_400_000
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
const PLANE = { kind: 'aircraft', id: 'abc123', name: 'BAW123' } as const

const direction = () => useLookStore.getState().direction
const aim = () => useAimStore.getState()
const whereIs = (object: SkyObject) => {
  const position = locate(object, GREENWICH, new Date())
  if (!position) throw new Error('It is nowhere')
  return position
}

/** Lets this much time pass, and then draws a frame. */
function frameAfter(ms: number, isMotionReduced = false) {
  vi.setSystemTime(Date.now() + ms)
  return moveView(isMotionReduced)
}

const showPlane = (changes = {}) =>
  useAircraftStore.setState({
    tracks: updateTracks(new Map(), [makeAircraft({ latitude: 51.7, ...changes })], Date.now()),
  })

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  useObserverStore.getState().choosePlace(GREENWICH)
  useClockStore.getState().returnToLive()
  useLookStore.setState({ direction: { azimuth: 180, elevation: 0 } })
  showPlane()
  useSelectionStore.getState().select(PLANE)
})

afterEach(() => {
  aim().stop()
  aim().dismissMessage()
  useSelectionStore.getState().clear()
  useClockStore.getState().returnToLive()
  useObserverStore.getState().forgetPlace()
  useAircraftStore.setState(useAircraftStore.getInitialState())
  vi.useRealTimers()
})

function expectCentred(object: SkyObject) {
  const { azimuth, elevation } = whereIs(object)
  expect(direction().azimuth).toBeCloseTo(azimuth)
  expect(direction().elevation).toBeCloseTo(elevation)
}

describe('following', () => {
  test('turns to the object, and then keeps it in the middle as it moves', () => {
    aim().follow()
    expect(frameAfter(100)).toBe(true)
    expect(direction().azimuth).not.toBeCloseTo(whereIs(PLANE).azimuth)

    frameAfter(1000)
    expectCentred(PLANE)
    const before = direction().azimuth
    frameAfter(20_000)
    expectCentred(PLANE)
    expect(direction().azimuth).toBeGreaterThan(before + 5)
  })

  test('jumps straight there with reduced motion', () => {
    aim().follow()
    expect(frameAfter(0, true)).toBe(false)
    expectCentred(PLANE)
  })

  test('stops when asked, when the phone starts to steer, and when the card closes', () => {
    aim().follow()
    aim().stop()
    frameAfter(1000)
    expect(direction()).toEqual({ azimuth: 180, elevation: 0 })

    aim().follow()
    usePhoneStore.setState({ status: 'starting' })
    expect(aim().aim).toBeNull()
    aim().follow()
    expect(usePhoneStore.getState().status).toBe('off')

    useSelectionStore.getState().clear()
    expect(aim()).toMatchObject({ aim: null, message: null })
  })

  test.each([
    [
      'sets',
      () => showPlane({ latitude: 52.3, barometricAltitudeFeet: 100 }),
      'BAW123 has gone below the horizon, so Gazer stopped following it.',
    ],
    [
      'disappears',
      () => useAircraftStore.setState({ tracks: new Map() }),
      'Gazer has lost track of BAW123, so it stopped following it.',
    ],
    [
      'is hidden by a Scrubbed clock',
      () => useClockStore.getState().pause(),
      'Planes are live only, so Gazer stopped following BAW123.',
    ],
  ])('stops with a message when the object %s', (_, change, message) => {
    aim().follow()
    frameAfter(1000)
    change()
    frameAfter(16)
    expect(aim()).toMatchObject({ aim: null, message })
  })

  test('follows a satellite until it sets, or its data no longer covers the time', async () => {
    const rise = whenIss(true, GREENWICH, NOW)
    vi.setSystemTime(rise)
    const stop = await showStations(NOW)
    // The first look asks the worker where they are.
    locate(ISS, GREENWICH, new Date())
    useSelectionStore.getState().select(ISS)
    aim().follow()
    frameAfter(1000)
    expectCentred(ISS)

    useClockStore.getState().jump(new Date(whenIss(false, GREENWICH, rise)))
    frameAfter(16)
    frameAfter(16)
    expect(aim().message).toBe('ISS has gone below the horizon, so Gazer stopped following it.')

    aim().follow()
    useClockStore.getState().jump(new Date(NOW + 30 * DAY))
    frameAfter(16)
    expect(aim().message).toBe('Gazer has lost track of ISS, so it stopped following it.')
    stop()
  })
})

test('turning to a point goes the short way, and then leaves the view alone', () => {
  useLookStore.setState({ direction: { azimuth: 350, elevation: 0 } })
  aim().turnTo({ azimuth: 10, elevation: 40 })
  frameAfter(350)
  expect(direction().azimuth).toBeCloseTo(0)
  expect(direction().elevation).toBeCloseTo(20)
  expect(frameAfter(1000)).toBe(false)
  expect(direction()).toEqual({ azimuth: 10, elevation: 40 })
  expect(aim().aim).toBeNull()
})
