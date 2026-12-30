import { beforeEach, describe, expect, test } from 'vitest'
import {
  fitFrame,
  growFrame,
  recallWindows,
  resizeFrame,
  SMALLEST,
  tileFrame,
  useWindowStore,
} from './window-store.ts'

const AREA = { width: 1000, height: 800 }
const FRAME = { x: 100, y: 100, width: 400, height: 300 }

beforeEach(() => useWindowStore.getState().reset())

describe('remembering', () => {
  test('a window that was moved is remembered once it is let go', () => {
    const { place, save } = useWindowStore.getState()
    place('settings', FRAME)
    expect(recallWindows()).toEqual({})
    save()
    expect(recallWindows()).toEqual({ settings: FRAME })
  })

  test('one can be put back, or all of them', () => {
    const { place, save, putBack, reset } = useWindowStore.getState()
    place('settings', FRAME)
    place('card', { ...FRAME, height: null })
    save()
    putBack('settings')
    expect(recallWindows()).toEqual({ card: { ...FRAME, height: null } })
    reset()
    expect(localStorage.getItem('gazer:windows')).toBeNull()
    expect(useWindowStore.getState().frames).toEqual({})
  })

  test.each([
    'not json',
    'null',
    '[]',
    '{"settings":{"x":"1","y":2,"width":3}}',
    '{"settings":null}',
    '{"nothing":{"x":1,"y":2,"width":300}}',
  ])('leaves out what it did not write: %s', (kept) => {
    localStorage.setItem('gazer:windows', kept)
    expect(recallWindows()).toEqual({})
  })
})

describe('staying in view', () => {
  test('a window comes back in when the browser gets smaller', () => {
    const small = { width: 390, height: 600 }
    expect(fitFrame({ x: 900, y: 700, width: 400, height: 900 }, small)).toEqual({
      x: 0,
      y: 0,
      width: 390,
      height: 600,
    })
    expect(fitFrame({ ...FRAME, x: -50, y: -50 }, AREA)).toEqual({ ...FRAME, x: 0, y: 0 })
  })

  test('with a height that follows what is in it, its title stays in reach', () => {
    const { y, height } = fitFrame({ ...FRAME, y: 5000, height: null }, AREA)
    expect(height).toBeNull()
    expect(y).toBe(AREA.height - SMALLEST.height)
  })
})

test('a window that needs more room than most is never made smaller than that', () => {
  const smallest = { width: 300, height: 440 }
  expect(fitFrame({ ...FRAME, width: 100, height: 100 }, AREA, smallest)).toMatchObject(smallest)
  const shrunk = { right: -900, down: -900 }
  expect(resizeFrame(FRAME, 'se', shrunk, AREA, smallest)).toMatchObject(smallest)
  expect(growFrame(FRAME, -900, AREA, smallest)).toMatchObject(smallest)
  expect(tileFrame('left', { width: 500, height: 300 }, FRAME, smallest).width).toBe(300)
})

describe('resizing', () => {
  test('moves only the edges that are dragged', () => {
    const by = { right: 50, down: 20 }
    expect(resizeFrame(FRAME, 'se', by, AREA)).toEqual({ ...FRAME, width: 450, height: 320 })
    expect(resizeFrame(FRAME, 'nw', by, AREA)).toEqual({ x: 150, y: 120, width: 350, height: 280 })
    expect(resizeFrame(FRAME, 'e', by, AREA)).toEqual({ ...FRAME, width: 450 })
  })

  test.each(['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const)(
    'never leaves the screen or gets too small: %s',
    (edges) => {
      for (const far of [-5000, 5000]) {
        const { x, y, width, height } = resizeFrame(FRAME, edges, { right: far, down: far }, AREA)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(x + width).toBeLessThanOrEqual(AREA.width)
        expect(y + (height ?? 0)).toBeLessThanOrEqual(AREA.height)
        expect(width).toBeGreaterThanOrEqual(SMALLEST.width)
        expect(height).toBeGreaterThanOrEqual(SMALLEST.height)
      }
    },
  )
})

describe('without dragging', () => {
  test('one press puts it on a side, in the middle or everywhere', () => {
    const left = tileFrame('left', AREA, FRAME)
    const right = tileFrame('right', AREA, FRAME)
    expect(left.x + left.width).toBeLessThan(right.x)
    expect(tileFrame('middle', AREA, FRAME)).toEqual({ ...FRAME, x: 300, y: 250 })
    expect(tileFrame('fill', AREA, FRAME).width).toBeGreaterThan(950)
  })

  test('one press makes it larger or smaller around its middle', () => {
    expect(growFrame(FRAME, 80, AREA)).toEqual({ x: 60, y: 60, width: 480, height: 380 })
    expect(growFrame(FRAME, -1000, AREA)).toMatchObject(SMALLEST)
  })
})
