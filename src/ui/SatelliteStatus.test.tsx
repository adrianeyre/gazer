import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useClockStore } from '../store/clock-store.ts'
import { useNoticeStore } from '../store/notice-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { useSatelliteStore, type SatelliteStore } from '../store/satellite-store.ts'
import { SatelliteStatus } from './SatelliteStatus.tsx'

const NOW = new Date('2026-12-29T12:00:00.000Z').getTime()
const HOUR = 3_600_000
const DAY = 24 * HOUR

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  useClockStore.getState().returnToLive()
  useObserverStore
    .getState()
    .choosePlace({ name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 })
})

afterEach(() => {
  useClockStore.getState().returnToLive()
  useObserverStore.getState().forgetPlace()
  useSatelliteStore.setState(useSatelliteStore.getInitialState())
  useNoticeStore.setState({ closed: [] })
  vi.useRealTimers()
})

/** What it says, to the eye and to a screen reader alike, apart from the button to close it. */
const words = () => screen.getByRole('status').querySelector('p')?.textContent ?? ''
function show(state: Partial<SatelliteStore>): string {
  useSatelliteStore.setState(state)
  render(<SatelliteStatus />)
  return words()
}
const downloaded = (age: number, otherAge = age) => ({
  fetchedAt: { stations: NOW - age, visual: NOW - otherAge },
})

const OLD =
  'Satellite data is 2 days old, so satellites may be out of place. The rest of the sky is right. Gazer will get new data once it has a connection.'

test('says nothing while loading, or before a place is chosen', () => {
  expect(show({})).toBe('')
  useObserverStore.getState().forgetPlace()
  act(() => useSatelliteStore.setState({ isUnavailable: true }))
  expect(screen.getByRole('status')).toHaveTextContent('')
})

describe('data more than 48 hours old', () => {
  test.each([
    ['not at 48 hours', 48 * HOUR, 0, ''],
    ['just after', 48 * HOUR + 1, 0, OLD],
    ['in either group', 0, 48 * HOUR + 1, OLD],
  ])('gives a warning: %s', (_, stations, visual, expected) => {
    expect(show(downloaded(stations, visual))).toBe(expected)
  })

  test('is by the present time, whatever the clock says', () => {
    useClockStore.getState().jump(new Date(NOW + 5 * DAY))
    expect(show(downloaded(HOUR))).toBe('')
  })

  test('gives the warning when it gets old while on screen', () => {
    show(downloaded(48 * HOUR))
    act(() => {
      vi.setSystemTime(NOW + 1000)
      useClockStore.getState().returnToLive()
    })
    expect(screen.getByRole('status')).toHaveTextContent(OLD)
  })
})

describe('a clock more than 7 days from the data', () => {
  const HIDDEN =
    'Satellites are hidden, because this time is more than 7 days from their data. Go back to live to see them.'
  const STILL_WORKS =
    'The rest of the sky still works. Gazer will get new data once it has a connection.'

  test.each([
    ['7 days later', 7 * DAY, ''],
    ['just over 7 days later', 7 * DAY + 1, HIDDEN],
    ['7 days earlier', -7 * DAY, ''],
    ['just over 7 days earlier', -7 * DAY - 1, HIDDEN],
  ])('gives a note: %s', (_, change, expected) => {
    useClockStore.getState().jump(new Date(NOW + change))
    expect(show(downloaded(0))).toBe(expected)
  })

  test('gives another note when the data is simply that old', () => {
    expect(show(downloaded(8 * DAY))).toBe(
      `Satellites are hidden, because their data is more than 7 days old. ${STILL_WORKS}`,
    )
  })

  test('says that only some are hidden when one group is newer', () => {
    expect(show(downloaded(0, 8 * DAY))).toBe(
      `Some satellites are hidden, because their data is more than 7 days old. ${STILL_WORKS}`,
    )
  })
})

test('says when there are none to show', () => {
  expect(show({ isUnavailable: true })).toBe(
    'Satellites can’t be loaded at the moment. The rest of the sky still works. Check your connection. Gazer will keep trying.',
  )
})

test('says to reload if the worker has failed, because trying again would not help', () => {
  expect(show({ isUnavailable: true, hasStopped: true })).toMatch(/still works\. Reload the page/)
})

test('once closed, a message stays away until something else goes wrong', () => {
  show(downloaded(49 * HOUR))
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(words()).toBe('')
  // A newer download that is old as well, and a new day, say nothing new.
  act(() => {
    vi.setSystemTime(NOW + DAY)
    useSatelliteStore.setState(downloaded(50 * HOUR))
  })
  expect(words()).toBe('')
  act(() => useSatelliteStore.setState({ isUnavailable: true }))
  expect(words()).toMatch(/can’t be loaded/)
})

test('it does not come back after another time or another message, but does once all was well', () => {
  show(downloaded(49 * HOUR))
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  act(() => useSatelliteStore.setState({ isUnavailable: true }))
  expect(words()).not.toBe('')
  act(() => useSatelliteStore.setState({ isUnavailable: false }))
  expect(words()).toBe('')
  act(() => useSatelliteStore.setState(downloaded(HOUR)))
  act(() => useSatelliteStore.setState(downloaded(49 * HOUR)))
  expect(words()).toMatch(/2 days/)
})

test('it does not come back when the view changes', () => {
  const { unmount } = render(<SatelliteStatus />)
  act(() => useSatelliteStore.setState(downloaded(49 * HOUR)))
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  unmount()
  render(<SatelliteStatus />)
  expect(words()).toBe('')
})

test('says when the full catalogue was refused, and that the others still show', () => {
  const text = show({ ...downloaded(HOUR), catalogueRetryAt: NOW + HOUR })
  expect(text).toMatch(
    /^The full satellite catalogue can’t be loaded.*only the usual satellites show.*after \d\d:00( [AP]M)?\.$/,
  )
})
