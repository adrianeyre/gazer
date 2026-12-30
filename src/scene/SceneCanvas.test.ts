import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { capFrames } from './SceneCanvas.tsx'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

test('performance mode draws no more than 30 times a second, however often it is asked', () => {
  const draw = vi.fn<() => void>()
  const { ask } = capFrames(draw)
  for (let ms = 0; ms < 1000; ms += 5) {
    ask()
    vi.advanceTimersByTime(5)
  }
  expect(draw.mock.calls.length).toBeGreaterThan(20)
  expect(draw.mock.calls.length).toBeLessThanOrEqual(31)
})

test('it always draws the last change, and then rests', () => {
  const draw = vi.fn<() => void>()
  const { ask, stop } = capFrames(draw)
  ask()
  vi.advanceTimersByTime(1000)
  expect(draw).toHaveBeenCalledTimes(1)
  vi.advanceTimersByTime(1000)
  expect(draw).toHaveBeenCalledTimes(1)
  ask()
  stop()
  vi.advanceTimersByTime(1000)
  expect(draw).toHaveBeenCalledTimes(1)
})
