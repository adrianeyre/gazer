import { act, fireEvent, render, screen } from '@testing-library/react'
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { shortestTurn } from '../../astro/angles.ts'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import { useAimStore } from '../../store/aim-store.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import {
  HIGHEST_ALTITUDE,
  LOWEST_ALTITUDE,
  START_ALTITUDE,
  useGlobeStore,
} from '../../store/globe-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { ISS, showStations } from '../../store/satellites.fixture.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { GlobeArea } from './GlobeArea.tsx'
import { moveGlobe, openGlobe } from './GlobeMover.tsx'
import { locateOnGlobe } from './globe-objects.ts'
import { lookFor, placeToGlobe } from './globe-space.ts'

const NOW = Date.parse('2026-12-29T12:00:00Z')
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
const PLANE = { kind: 'aircraft', id: 'abc123', name: 'BAW123' } as const

const look = () => useGlobeStore.getState().look
const whereIsIss = () => {
  const at = locateOnGlobe(ISS, GREENWICH, new Date())
  if (!at) throw new Error('No ISS')
  return lookFor(at)
}
function frameAfter(ms: number) {
  vi.setSystemTime(Date.now() + ms)
  return moveGlobe(false)
}

let stop = () => {}
beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  useGlobeStore.setState(useGlobeStore.getInitialState())
  useObserverStore.getState().choosePlace(GREENWICH)
  stop = await showStations(NOW)
  // The worker answers after the first time of asking.
  locateOnGlobe(ISS, GREENWICH, new Date())
})
afterEach(() => {
  act(() => {
    stop()
    useViewStore.getState().choose('sky')
    useAimStore.getState().stop()
    useAimStore.getState().dismissMessage()
    useSelectionStore.getState().clear()
    useClockStore.getState().returnToLive()
    useObserverStore.getState().forgetPlace()
    useAircraftStore.setState(useAircraftStore.getInitialState())
  })
  vi.useRealTimers()
})

test('opens over the Observer, or over what is picked out', () => {
  openGlobe()
  expect(look()).toEqual({ ...lookFor(placeToGlobe(GREENWICH)), altitude: START_ALTITUDE })
  useSelectionStore.getState().select(ISS)
  openGlobe()
  expect(look()).toMatchObject(whereIsIss())
  useSelectionStore.getState().select({ kind: 'body', name: 'Jupiter' })
  openGlobe()
  expect(look()).toMatchObject(lookFor(placeToGlobe(GREENWICH)))
})

test('turns smoothly to a place, the short way, and then stops', () => {
  useGlobeStore.getState().lookAt({ latitude: 0, longitude: 170 })
  useGlobeStore.getState().turnTo({ latitude: 10, longitude: -170 })
  expect(frameAfter(450)).toBe(true)
  expect(Math.abs(shortestTurn(look().longitude))).toBeCloseTo(180)
  expect(look().latitude).toBeCloseTo(5)
  expect(frameAfter(600)).toBe(false)
  expect(look()).toMatchObject({ latitude: 10, longitude: -170 })
  expect(useGlobeStore.getState().turn).toBeNull()
})

test('keeps what is followed in the middle, from above it', () => {
  useGlobeStore.getState().lookAt({ altitude: LOWEST_ALTITUDE })
  useSelectionStore.getState().select(ISS)
  useAimStore.getState().follow()
  frameAfter(1000)
  const before = look()
  expect(before).toMatchObject(whereIsIss())
  // The ISS is about 0.066 of the Earth's radius up.
  expect(before.altitude).toBeGreaterThan(0.1)
  frameAfter(3000)
  expect(look()).toMatchObject(whereIsIss())
  expect(look().longitude).not.toBe(before.longitude)
})

test('says why it stopped following a plane', () => {
  useAircraftStore.setState({ tracks: updateTracks(new Map(), [makeAircraft()], NOW) })
  useSelectionStore.getState().select(PLANE)
  useAimStore.getState().follow()
  frameAfter(1000)
  useClockStore.getState().pause()
  expect(frameAfter(16)).toBe(false)
  expect(useAimStore.getState()).toMatchObject({
    aim: null,
    message: 'Planes are live only, so Gazer stopped following BAW123.',
  })
  expect(useGlobeStore.getState().turn).toBeNull()
})

function renderGlobe() {
  // oxlint-disable-next-line react/no-children-prop -- there is no JSX here
  render(createElement(GlobeArea, { onPick: () => {}, children: null }))
  const globe = screen.getByRole('application', { name: /^Globe/ })
  Object.defineProperty(globe, 'clientHeight', { value: 600 })
  Object.defineProperty(globe, 'clientWidth', { value: 800 })
  globe.setPointerCapture = () => {}
  return globe
}

const drag = (globe: HTMLElement, right: number, down: number) => {
  fireEvent.pointerDown(globe, { pointerId: 1, clientX: 300, clientY: 300 })
  fireEvent.pointerMove(globe, { pointerId: 1, clientX: 300 + right, clientY: 300 + down })
}

describe('turning by hand', () => {
  beforeEach(() => useGlobeStore.getState().lookAt({ latitude: 0, longitude: 0 }))

  test('the ground moves with the pointer', () => {
    drag(renderGlobe(), 60, 30)
    expect(look().longitude).toBeLessThan(0)
    expect(look().latitude).toBeCloseTo(-look().longitude / 2)
  })

  test('a drag turns it less when zoomed in', () => {
    useGlobeStore.getState().lookAt({ altitude: 0.24 })
    drag(renderGlobe(), 60, 0)
    const close = look().longitude
    useGlobeStore.getState().lookAt({ longitude: 0, altitude: 2.4 })
    fireEvent.keyDown(screen.getByRole('application'), { key: 'ArrowLeft' })
    // An arrow key moves a twelfth of the height, which is 50 pixels here.
    expect(look().longitude).toBeCloseTo((close * 10 * 50) / 60)
  })

  test.each([
    ['ArrowRight', 1, 0],
    ['ArrowLeft', -1, 0],
    ['ArrowUp', 0, 1],
    ['ArrowDown', 0, -1],
  ])('%s turns it', (key, east, north) => {
    fireEvent.keyDown(renderGlobe(), { key })
    expect(Math.sign(look().longitude)).toBe(east)
    expect(Math.sign(look().latitude)).toBe(north)
  })

  test('it stops at the poles', () => {
    const globe = renderGlobe()
    for (let press = 0; press < 40; press += 1) fireEvent.keyDown(globe, { key: 'ArrowUp' })
    expect(look().latitude).toBe(90)
  })

  test('plus and minus zoom, within limits', () => {
    useViewStore.getState().choose('globe')
    const globe = renderGlobe()
    const press = (key: string, end: number) => {
      // Pressing on after the end goes to the next view.
      for (let left = 60; left > 0 && look().altitude !== end; left -= 1) {
        fireEvent.keyDown(globe, { key })
      }
      expect(look().altitude).toBe(end)
    }
    press('+', LOWEST_ALTITUDE)
    press('-', HIGHEST_ALTITUDE)
    expect(useViewStore.getState().view).toBe('globe')
  })

  test('it takes over from following, but a tap does not', () => {
    useSelectionStore.getState().select(ISS)
    useAimStore.getState().follow()
    const globe = renderGlobe()
    drag(globe, 3, 0)
    expect(useAimStore.getState().aim?.kind).toBe('follow')
    drag(globe, 40, 0)
    expect(useAimStore.getState().aim).toBeNull()
    expect(useGlobeStore.getState().turn).toBeNull()
  })
})

test('turns to an exact height, until someone zooms by hand', () => {
  useGlobeStore.getState().lookAt({ latitude: 0, longitude: 0, altitude: 2.4 })
  useGlobeStore.getState().turnTo({
    latitude: 10,
    longitude: 10,
    altitude: 0.3,
    isExact: true,
    shift: { right: 0, up: 1 },
  })
  frameAfter(1000)
  expect(look()).toMatchObject({ latitude: 10, longitude: 10, altitude: 0.3 })
  expect(look().shift?.up).toBe(1)
  useGlobeStore.getState().turnBy(1, 0)
  expect(look().shift?.up).toBeLessThan(1)

  useGlobeStore.getState().turnTo({ latitude: 0, longitude: 0, altitude: 1, isExact: true })
  frameAfter(100)
  useGlobeStore.getState().zoomBy(1.5)
  expect(useGlobeStore.getState().turn).toBeNull()
})
