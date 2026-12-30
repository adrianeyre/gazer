import { expect, test, vi } from 'vitest'
import { LOW_FOR_MS, watchFrameRate } from './frame-rate.ts'

/** Draws for a while at a steady rate, and gives back the time at the end. */
function draw(
  frame: (start: number, end: number) => void,
  fps: number,
  ms: number,
  from = 0,
  frameMs = 1000 / fps,
): number {
  let now = from
  for (; now < from + ms; now += 1000 / fps) frame(now, now + frameMs)
  return now
}
const watch = () => {
  const onLow = vi.fn<() => void>()
  return { onLow, frame: watchFrameRate(onLow) }
}

test('says so when the frame rate stays low', () => {
  const { onLow, frame } = watch()
  draw(frame, 15, LOW_FOR_MS - 1000)
  expect(onLow).not.toHaveBeenCalled()
  draw(frame, 15, 2000, LOW_FOR_MS - 1000)
  expect(onLow).toHaveBeenCalledTimes(1)
})

test.each([60, 30])('%d frames a second is fast enough', (fps) => {
  const { onLow, frame } = watch()
  draw(frame, fps, 5 * LOW_FOR_MS)
  expect(onLow).not.toHaveBeenCalled()
})

test('a slow moment is not enough', () => {
  const { onLow, frame } = watch()
  const now = draw(frame, 10, 2000)
  draw(frame, 60, 3 * LOW_FOR_MS, now)
  expect(onLow).not.toHaveBeenCalled()
})

test('a view at rest draws once a second, which is not slow', () => {
  const { onLow, frame } = watch()
  draw(frame, 1, 10 * LOW_FOR_MS, 0, 16)
  expect(onLow).not.toHaveBeenCalled()
})

test('time in a hidden tab does not count', () => {
  const { onLow, frame } = watch()
  const now = draw(frame, 60, LOW_FOR_MS / 2)
  draw(frame, 60, LOW_FOR_MS / 2, now + 60_000)
  expect(onLow).not.toHaveBeenCalled()
})

test('someone who presses a key now and then does not make a fast device look slow', () => {
  const { onLow, frame } = watch()
  draw(frame, 5, 3 * LOW_FOR_MS, 0, 16)
  expect(onLow).not.toHaveBeenCalled()
})

test('a frame that was put off until a hidden tab was seen again does not count', () => {
  const { onLow, frame } = watch()
  const now = draw(frame, 60, LOW_FOR_MS / 2)
  frame(now, now + 60_000)
  draw(frame, 60, LOW_FOR_MS / 2, now + 60_000)
  expect(onLow).not.toHaveBeenCalled()
})
