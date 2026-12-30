import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { LIVE } from '../astro/clock.ts'
import { currentTime, startClock, useClockStore } from './clock-store.ts'

const NOW = '2026-12-29T18:00:00.000Z'
const SECOND = 1000
const MINUTE = 60 * SECOND
const FIRST_MOMENT = '1900-01-01T00:00:00.000Z'
const LAST_MOMENT = '2100-12-31T23:59:59.999Z'

let stopClock: () => void

beforeEach(() => {
  vi.useFakeTimers({ now: new Date(NOW) })
  useClockStore.setState({ clock: LIVE })
  stopClock = startClock()
})

afterEach(() => {
  stopClock()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const clock = () => useClockStore.getState()
const mode = () => clock().clock.mode
/** What the views show. */
const shown = () => clock().time.toISOString()

describe('Live', () => {
  test('moves with the present', () => {
    expect(mode()).toBe('live')
    expect(shown()).toBe(NOW)

    vi.advanceTimersByTime(5 * SECOND)

    expect(shown()).toBe('2026-12-29T18:00:05.000Z')
  })

  test('shows the correct time straight away after the tab was in the background', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    // The time moves on, but no timer runs.
    vi.setSystemTime('2026-12-30T07:30:00.000Z')
    expect(shown()).toBe(NOW)

    visibility.mockReturnValue('visible')
    document.dispatchEvent(new Event('visibilitychange'))

    expect(shown()).toBe('2026-12-30T07:30:00.000Z')
  })

  test('shows the correct time straight away after the browser brings back a closed page', () => {
    vi.setSystemTime('2026-12-30T07:30:00.000Z')
    window.dispatchEvent(new Event('pageshow'))
    expect(shown()).toBe('2026-12-30T07:30:00.000Z')
  })

  test('running at normal speed changes nothing', () => {
    clock().run(1)
    expect(mode()).toBe('live')
  })
})

describe('Scrubbed', () => {
  test('a paused clock stays still', () => {
    clock().pause()
    vi.advanceTimersByTime(10 * MINUTE)

    expect(mode()).toBe('scrubbed')
    expect(shown()).toBe(NOW)
  })

  test('a jump from Live carries on at normal speed from the new time', () => {
    clock().jump(new Date('1969-07-20T20:17:40Z'))
    expect(mode()).toBe('scrubbed')
    expect(shown()).toBe('1969-07-20T20:17:40.000Z')

    vi.advanceTimersByTime(10 * SECOND)
    expect(shown()).toBe('1969-07-20T20:17:50.000Z')
  })

  test('a jump while paused stays paused', () => {
    clock().pause()
    clock().jump(new Date('2030-01-01T00:00:00Z'))
    vi.advanceTimersByTime(MINUTE)

    expect(shown()).toBe('2030-01-01T00:00:00.000Z')
  })

  test('runs faster, then slower, without losing its place', () => {
    clock().run(60)
    vi.advanceTimersByTime(30 * SECOND)
    expect(mode()).toBe('scrubbed')
    expect(shown()).toBe('2026-12-29T18:30:00.000Z')

    clock().run(1)
    vi.advanceTimersByTime(30 * SECOND)
    expect(shown()).toBe('2026-12-29T18:30:30.000Z')
  })

  test('runs backwards', () => {
    clock().run(-3600)
    vi.advanceTimersByTime(2 * SECOND)
    expect(shown()).toBe('2026-12-29T16:00:00.000Z')
  })

  test('gives the exact time between ticks', () => {
    clock().run(1000)
    vi.advanceTimersByTime(16)
    expect(currentTime().toISOString()).toBe('2026-12-29T18:00:16.000Z')
  })

  test('returns to the present, not to where Live was left', () => {
    clock().pause()
    vi.advanceTimersByTime(MINUTE)
    clock().returnToLive()

    expect(mode()).toBe('live')
    expect(shown()).toBe('2026-12-29T18:01:00.000Z')
    vi.advanceTimersByTime(SECOND)
    expect(shown()).toBe('2026-12-29T18:01:01.000Z')
  })
})

describe('the limits', () => {
  test.each([
    ['the end of 2100', '2100-12-31T23:59:00Z', 3600, LAST_MOMENT],
    ['the start of 1900', '1900-01-01T00:01:00Z', -3600, FIRST_MOMENT],
  ])('running into %s pauses there', (_, start, speed, limit) => {
    clock().jump(new Date(start))
    clock().run(speed)
    vi.advanceTimersByTime(MINUTE)

    expect(shown()).toBe(limit)
    expect(clock().clock).toMatchObject({ mode: 'scrubbed', speed: 0 })

    // It can leave again at once, rather than first making up the time it ran past the limit.
    clock().run(-speed)
    vi.advanceTimersByTime(SECOND)
    expect(currentTime().getTime()).toBe(new Date(limit).getTime() - speed * SECOND)
  })

  test.each([
    ['2500-01-01', LAST_MOMENT],
    ['0044-03-15', FIRST_MOMENT],
  ])('a jump to %s stops at the limit', (target, limit) => {
    clock().jump(new Date(target))
    expect(shown()).toBe(limit)
    vi.advanceTimersByTime(MINUTE)
    expect(shown() >= FIRST_MOMENT && shown() <= LAST_MOMENT).toBe(true)
  })

  test('time never goes past a limit, even before the next tick', () => {
    clock().run(1e12)
    vi.advanceTimersByTime(16)
    expect(currentTime().toISOString()).toBe(LAST_MOMENT)
  })
})

test.each([
  ['speed', () => clock().run(Number.NaN)],
  ['speed', () => clock().run(Number.POSITIVE_INFINITY)],
  ['time', () => clock().jump(new Date('yesterday'))],
])('refuses a %s that makes no sense, and carries on', (_, change) => {
  expect(change).toThrow(RangeError)
  expect(mode()).toBe('live')
})

test('stops ticking when it is no longer needed', () => {
  stopClock()
  expect(vi.getTimerCount()).toBe(0)
})
