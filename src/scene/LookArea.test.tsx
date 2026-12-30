import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAimStore } from '../store/aim-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { useViewStore } from '../store/view-store.ts'
import {
  NARROWEST_FIELD_OF_VIEW,
  START_FIELD_OF_VIEW,
  WIDEST_FIELD_OF_VIEW,
} from './look-direction.ts'
import { LookArea } from './LookArea.tsx'

const HEIGHT = 600

function renderSky() {
  render(<LookArea>sky</LookArea>)
  const sky = screen.getByRole('application')
  // jsdom has no layout and no pointer capture.
  Object.defineProperty(sky, 'clientHeight', { value: HEIGHT })
  sky.setPointerCapture = () => {}
  return sky
}

const direction = () => useLookStore.getState().direction

const fieldOfView = () => useLookStore.getState().fieldOfView

let now = Date.now()
beforeEach(() => {
  // Long after the last scroll, which may have gone on to another view.
  now += 60_000
  vi.useFakeTimers({ now, toFake: ['Date'] })
  useViewStore.getState().choose('sky')
  useLookStore.setState({
    direction: { azimuth: 180, elevation: 0 },
    fieldOfView: START_FIELD_OF_VIEW,
  })
})
afterEach(() => void vi.useRealTimers())

describe('dragging', () => {
  test('moves the sky with the pointer', () => {
    const sky = renderSky()

    fireEvent.pointerDown(sky, { pointerId: 1, clientX: 300, clientY: 300 })
    fireEvent.pointerMove(sky, { pointerId: 1, clientX: 400, clientY: 360 })

    const degreesPerPixel = START_FIELD_OF_VIEW / HEIGHT
    expect(direction().azimuth).toBeCloseTo(180 - 100 * degreesPerPixel)
    expect(direction().elevation).toBeCloseTo(60 * degreesPerPixel)
  })

  test('does not turn with the second finger', () => {
    const sky = renderSky()

    fireEvent.pointerDown(sky, { pointerId: 1, clientX: 300, clientY: 300 })
    fireEvent.pointerDown(sky, { pointerId: 2, clientX: 0, clientY: 0 })
    fireEvent.pointerMove(sky, { pointerId: 2, clientX: 100, clientY: 100 })

    expect(direction()).toEqual({ azimuth: 180, elevation: 0 })
  })

  test('turns less when zoomed in, so that the sky stays under the pointer', () => {
    const sky = renderSky()
    useLookStore.setState({ fieldOfView: 30 })

    fireEvent.pointerDown(sky, { pointerId: 1, clientX: 300, clientY: 300 })
    fireEvent.pointerMove(sky, { pointerId: 1, clientX: 300, clientY: 400 })

    expect(direction().elevation).toBeCloseTo(100 * (30 / HEIGHT))
  })

  test('stops when the pointer is released', () => {
    const sky = renderSky()

    fireEvent.pointerDown(sky, { pointerId: 1, clientX: 300, clientY: 300 })
    fireEvent.lostPointerCapture(sky, { pointerId: 1 })
    fireEvent.pointerMove(sky, { pointerId: 1, clientX: 400, clientY: 400 })

    expect(direction()).toEqual({ azimuth: 180, elevation: 0 })
  })
})

describe('the arrow keys', () => {
  test.each([
    ['ArrowLeft', { azimuth: 175, elevation: 0 }],
    ['ArrowRight', { azimuth: 185, elevation: 0 }],
    ['ArrowUp', { azimuth: 180, elevation: 5 }],
    ['ArrowDown', { azimuth: 180, elevation: -5 }],
  ])('%s turns the view', (key, expected) => {
    fireEvent.keyDown(renderSky(), { key })

    expect(direction()).toEqual(expected)
  })

  test('leave browser shortcuts alone', () => {
    fireEvent.keyDown(renderSky(), { key: 'ArrowLeft', altKey: true })

    expect(direction()).toEqual({ azimuth: 180, elevation: 0 })
  })
})

/** Puts two fingers down this many pixels apart, then moves the second one. */
function pinch(from: number, to: number) {
  const sky = renderSky()
  fireEvent.pointerDown(sky, { pointerId: 1, clientX: 100, clientY: 300 })
  fireEvent.pointerDown(sky, { pointerId: 2, clientX: 100 + from, clientY: 300 })
  fireEvent.pointerMove(sky, { pointerId: 2, clientX: 100 + to, clientY: 300 })
  return sky
}

describe('pinching', () => {
  test('spreading two fingers zooms in, by as much as they spread', () => {
    pinch(100, 200)
    expect(fieldOfView()).toBeCloseTo(START_FIELD_OF_VIEW / 2)
    expect(direction()).toEqual({ azimuth: 180, elevation: 0 })
  })

  test('bringing them together zooms out', () => {
    pinch(100, 80)
    expect(fieldOfView()).toBeCloseTo(START_FIELD_OF_VIEW / 0.8)
  })

  test('the finger that stays down carries on turning, without a jump', () => {
    const sky = pinch(100, 200)
    fireEvent.lostPointerCapture(sky, { pointerId: 1 })
    expect(direction()).toEqual({ azimuth: 180, elevation: 0 })

    fireEvent.pointerMove(sky, { pointerId: 2, clientX: 310, clientY: 300 })
    expect(direction().azimuth).toBeCloseTo(180 - 10 * (fieldOfView() / HEIGHT))
  })
})

describe('pinching a trackpad', () => {
  test('zooms a little for each small step, as most browsers report it', () => {
    fireEvent.wheel(renderSky(), { deltaY: -10, ctrlKey: true })
    expect(fieldOfView()).toBeCloseTo(START_FIELD_OF_VIEW / Math.exp(0.1))
  })

  test('zooms by the size of the pinch in Safari', () => {
    const sky = renderSky()
    const gesture = (type: string, scale: number) =>
      fireEvent(sky, Object.assign(new Event(type, { cancelable: true }), { scale }))

    expect(gesture('gesturestart', 1)).toBe(false)
    gesture('gesturechange', 1.5)
    gesture('gesturechange', 2)
    expect(fieldOfView()).toBeCloseTo(START_FIELD_OF_VIEW / 2)

    // A new pinch starts from the present size.
    gesture('gesturestart', 1)
    gesture('gesturechange', 1)
    expect(fieldOfView()).toBeCloseTo(START_FIELD_OF_VIEW / 2)
  })
})

describe('scrolling', () => {
  test('up zooms in and down zooms out, without scrolling the page', () => {
    const sky = renderSky()
    // False means that the browser's own action was stopped.
    expect(fireEvent.wheel(sky, { deltaY: -100 })).toBe(false)
    expect(fieldOfView()).toBeLessThan(START_FIELD_OF_VIEW)

    fireEvent.wheel(sky, { deltaY: 100 })
    expect(fieldOfView()).toBeCloseTo(START_FIELD_OF_VIEW)
    fireEvent.wheel(sky, { deltaY: 100 })
    expect(fieldOfView()).toBeGreaterThan(START_FIELD_OF_VIEW)
  })

  test('stops at the limits', () => {
    const sky = renderSky()
    for (let turn = 0; turn < 50; turn += 1) fireEvent.wheel(sky, { deltaY: -1000 })
    expect(fieldOfView()).toBe(NARROWEST_FIELD_OF_VIEW)
    for (let turn = 0; turn < 50; turn += 1) fireEvent.wheel(sky, { deltaY: 1000 })
    expect(fieldOfView()).toBe(WIDEST_FIELD_OF_VIEW)
  })
})

describe('the plus and minus keys', () => {
  test('zoom in and out', () => {
    const sky = renderSky()
    fireEvent.keyDown(sky, { key: '=' })
    expect(fieldOfView()).toBeLessThan(START_FIELD_OF_VIEW)
    fireEvent.keyDown(sky, { key: '-' })
    fireEvent.keyDown(sky, { key: '-' })
    expect(fieldOfView()).toBeGreaterThan(START_FIELD_OF_VIEW)
  })

  test('leave the browser’s own zoom alone', () => {
    fireEvent.keyDown(renderSky(), { key: '+', ctrlKey: true })
    expect(fieldOfView()).toBe(START_FIELD_OF_VIEW)
  })
})

function renderPickable() {
  const onPick = vi.fn<(area: HTMLElement, at: { x: number; y: number }) => void>()
  render(<LookArea onPick={onPick}>sky</LookArea>)
  const sky = screen.getByRole('application')
  sky.setPointerCapture = () => {}
  return { sky, onPick }
}

const touch = (sky: HTMLElement, moves: number) => {
  fireEvent.pointerDown(sky, { pointerId: 1, clientX: 100, clientY: 200 })
  fireEvent.pointerMove(sky, { pointerId: 1, clientX: 100 + moves, clientY: 200 })
  fireEvent.pointerUp(sky, { pointerId: 1, clientX: 100 + moves, clientY: 200 })
  fireEvent.lostPointerCapture(sky, { pointerId: 1 })
}

const follow = () => useAimStore.getState().follow()

describe('tapping', () => {
  test('picks what is there, even if the finger moves a little, but a drag does not', () => {
    const { sky, onPick } = renderPickable()
    touch(sky, 5)
    expect(onPick).toHaveBeenCalledExactlyOnceWith(sky, { x: 105, y: 200 })
    touch(sky, 50)
    expect(onPick).toHaveBeenCalledOnce()
  })

  test('with two fingers picks nothing', () => {
    const { sky, onPick } = renderPickable()
    fireEvent.pointerDown(sky, { pointerId: 1, clientX: 100, clientY: 200 })
    fireEvent.pointerDown(sky, { pointerId: 2, clientX: 200, clientY: 200 })
    fireEvent.pointerUp(sky, { pointerId: 2, clientX: 200, clientY: 200 })
    fireEvent.pointerUp(sky, { pointerId: 1, clientX: 100, clientY: 200 })
    expect(onPick).not.toHaveBeenCalled()
  })

  test('Enter picks what is in the middle', () => {
    const { sky, onPick } = renderPickable()
    fireEvent.keyDown(sky, { key: 'Enter' })
    expect(onPick).toHaveBeenCalledOnce()
  })

  test('does not stop the view from following, but a drag or an arrow key does', () => {
    const { sky } = renderPickable()
    follow()
    touch(sky, 5)
    expect(useAimStore.getState().aim).not.toBeNull()
    touch(sky, 50)
    expect(useAimStore.getState().aim).toBeNull()
    follow()
    fireEvent.keyDown(sky, { key: 'ArrowLeft' })
    expect(useAimStore.getState().aim).toBeNull()
  })
})
