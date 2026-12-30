import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useClockStore } from '../store/clock-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { skyColours } from './sky-colours.ts'
import { observerNow } from './useObserverFrame.ts'

const HOUR = 3600

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2026-06-21T13:00:00Z') })
  useObserverStore
    .getState()
    .choosePlace({ name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 })
})

afterEach(() => {
  useClockStore.getState().returnToLive()
  useObserverStore.getState().forgetPlace()
  vi.useRealTimers()
})

test('the Sun and the sky follow a clock that runs fast, from one frame to the next', () => {
  useClockStore.getState().run(HOUR)
  const heights: number[] = []
  // Nothing ticks here, so a change can only come from reading the clock for each frame.
  for (let frame = 0; frame < 11 * 60; frame += 1) {
    heights.push(observerNow().sun.elevation)
    vi.setSystemTime(Date.now() + 1000 / 60)
  }

  // From 13:00 to midnight in 11 seconds, a little lower in each frame.
  expect(heights[0]).toBeCloseTo(59.6, 0)
  expect(heights.at(-1)).toBeCloseTo(-15, 0)
  heights.slice(1).forEach((height, index) => {
    const before = heights[index] ?? NaN
    expect(before - height).toBeGreaterThan(0)
    expect(before - height).toBeLessThan(0.3)
  })
  expect(skyColours(heights.at(-1) ?? NaN)).not.toEqual(skyColours(heights[0] ?? NaN))
})

test('a paused clock keeps the Sun still', () => {
  useClockStore.getState().pause()
  const { sun } = observerNow()
  vi.setSystemTime('2026-06-21T20:00:00Z')
  expect(observerNow().sun).toEqual(sun)
})

test('before a place is chosen, it is dusk in the west', () => {
  useObserverStore.getState().forgetPlace()
  expect(observerNow()).toMatchObject({ place: null, sun: { azimuth: 270, elevation: -6 } })
})
