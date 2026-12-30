import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { updateTracks } from '../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../data/aircraft/aircraft.fixture.ts'
import { useAircraftStore, type AircraftStore } from '../store/aircraft-store.ts'
import { startClock, useClockStore } from '../store/clock-store.ts'
import { useLayerStore } from '../store/layer-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { useSatelliteStore } from '../store/satellite-store.ts'
import { AircraftStatus } from './AircraftStatus.tsx'
import { formatAgo, formatTime } from './aircraft-status.ts'

const NOW = new Date('2026-12-29T12:00:00.000Z').getTime()
const SECOND = 1000
const HOUR = 3600 * SECOND

let stopClock = () => {}

beforeEach(() => {
  // Only the date stands still, so that the store and the keyboard still work.
  vi.useFakeTimers({ now: NOW, toFake: ['Date', 'setInterval', 'clearInterval'] })
  useObserverStore
    .getState()
    .choosePlace({ name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 })
  stopClock = startClock()
})

afterEach(() => {
  stopClock()
  useClockStore.getState().returnToLive()
  useObserverStore.getState().forgetPlace()
  useAircraftStore.setState(useAircraftStore.getInitialState())
  useSatelliteStore.setState(useSatelliteStore.getInitialState())
  vi.useRealTimers()
})

const planes = (count: number) =>
  updateTracks(
    new Map(),
    Array.from({ length: count }, (_, index) => makeAircraft({ id: `abc12${index}` })),
    NOW,
  )

function show(state: Partial<AircraftStore>) {
  useAircraftStore.setState(state)
  render(<AircraftStatus />)
}

const button = () => screen.getByRole('button', { name: /^Status:/ })
/** What a screen reader reads out when it changes. */
const announcement = () => screen.getByRole('status').textContent
const failed = { retryAt: NOW + 20 * SECOND, isQuotaUsedUp: false }

test('says nothing before a place is chosen', () => {
  useObserverStore.getState().forgetPlace()
  show({})
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test.each<[string, Partial<AircraftStore>, string, string]>([
  ['waiting for the first answer', {}, 'Looking for planes…', ''],
  ['showing', { answeredAt: NOW, tracks: planes(3) }, '3 planes overhead', 'Showing planes'],
  ['showing one', { answeredAt: NOW, tracks: planes(1) }, '1 plane overhead', 'Showing planes'],
  ['simply not there', { answeredAt: NOW }, 'No planes overhead', 'No planes overhead'],
  [
    'delayed',
    { answeredAt: NOW - 90 * SECOND, problem: failed, tracks: planes(2) },
    'Planes delayed',
    'Planes delayed',
  ],
  ['unavailable from the start', { problem: failed }, 'Planes unavailable', 'Planes unavailable'],
  [
    'unavailable for so long that they have faded out',
    { answeredAt: NOW - 151 * SECOND, problem: failed },
    'Planes unavailable',
    'Planes unavailable',
  ],
  [
    'out of requests for the day',
    { answeredAt: NOW, problem: { retryAt: NOW + 12 * HOUR, isQuotaUsedUp: true } },
    `No more planes until ${formatTime(NOW + 12 * HOUR)}`,
    `No more planes until ${formatTime(NOW + 12 * HOUR)}`,
  ],
  [
    'one late update, which is not worth a mention',
    { answeredAt: NOW - 40 * SECOND, problem: failed, tracks: planes(2) },
    '2 planes overhead',
    'Showing planes',
  ],
])('%s', (_, state, summary, spoken) => {
  show(state)
  expect(button()).toHaveTextContent(`Status: ${summary}`)
  expect(announcement()).toBe(spoken)
})

test('a Scrubbed clock hides planes, and says so', () => {
  useClockStore.getState().jump(new Date(NOW + HOUR))
  show({ answeredAt: NOW, tracks: planes(3) })
  expect(button()).toHaveTextContent('Planes are live only')
  act(() => useClockStore.getState().returnToLive())
  expect(button()).toHaveTextContent('3 planes overhead')
})

test('says when the filters hide planes', () => {
  show({ answeredAt: NOW, tracks: planes(3) })
  act(() => useLayerStore.getState().toggle('aircraft'))
  expect(button()).toHaveTextContent('Planes are switched off')
  act(() => useLayerStore.getState().toggle('aircraft'))
  expect(button()).toHaveTextContent('3 planes overhead')
})

test('screen readers hear a change of state, but not each update', () => {
  show({ answeredAt: NOW, tracks: planes(3) })
  const region = screen.getByRole('status')
  const changes = vi.fn<MutationCallback>()
  const observer = new MutationObserver(changes)
  observer.observe(region, { childList: true, characterData: true, subtree: true })

  act(() => useAircraftStore.setState({ answeredAt: NOW + SECOND, tracks: planes(5) }))
  act(() => {
    vi.advanceTimersByTime(5 * SECOND)
  })
  expect(button()).toHaveTextContent('5 planes overhead')
  expect(observer.takeRecords()).toEqual([])

  act(() => useAircraftStore.setState({ tracks: new Map() }))
  expect(observer.takeRecords()).not.toEqual([])
  expect(announcement()).toBe('No planes overhead')
})

test('the panel shows where the data comes from and how fresh it is', async () => {
  const user = userEvent.setup()
  useSatelliteStore.setState({ fetchedAt: { stations: NOW, visual: NOW - 3 * HOUR } })
  show({ answeredAt: NOW, tracks: planes(3), quotaRemaining: 87, lastFetchedAt: NOW })
  await user.tab()
  await user.keyboard('{Enter}')

  const panel = screen.getByRole('region', { name: 'Status' })
  // The older of the two groups.
  expect(within(panel).getByText(/downloaded 3 hours ago/)).toBeVisible()
  expect(within(panel).getByRole('link', { name: 'CelesTrak' })).toHaveAttribute(
    'href',
    'https://celestrak.org',
  )
  expect(within(panel).getByText('87')).toBeVisible()
  expect(within(panel).getByRole('link', { name: 'AvioADSB' })).toHaveAttribute(
    'href',
    'https://avioadsb.org',
  )
  expect(within(panel).getByRole('link', { name: 'adsbdb' })).toHaveAttribute(
    'href',
    'https://www.adsbdb.com',
  )
  act(() => {
    vi.advanceTimersByTime(12 * SECOND)
  })
  expect(within(panel).getByText('12 seconds ago')).toBeVisible()

  await user.keyboard('{Escape}')
  expect(panel).not.toBeInTheDocument()
  expect(button()).toHaveFocus()
})

test('the panel says when planes return, and that the rest of the sky still works', async () => {
  const user = userEvent.setup()
  const retryAt = NOW + 12 * HOUR
  show({ problem: { retryAt, isQuotaUsedUp: true }, quotaRemaining: 0 })
  await user.click(button())
  const text = `Planes return at ${formatTime(retryAt)}. The rest of the sky still works.`
  expect(screen.getByText(new RegExp(text))).toBeVisible()
  expect(screen.getByText('None yet')).toBeVisible()
})

test.each([
  [0, 'now'],
  [59, '59 seconds ago'],
  [60, '1 minute ago'],
  [7300, '2 hours ago'],
  [3 * 86_400, '3 days ago'],
])('%d seconds is written as %j', (seconds, text) => {
  expect(formatAgo(NOW - seconds * SECOND, NOW)).toBe(text)
})

test('offline, it says that planes need a connection and that the rest works', async () => {
  const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  show({ answeredAt: NOW, tracks: planes(3) })
  expect(button()).toHaveTextContent('Offline: planes need a connection')
  expect(announcement()).toBe('Offline: planes need a connection')
  await userEvent.click(button())
  expect(screen.getByText(/The Sun, Moon, planets and stars still work/)).toBeVisible()

  onLine.mockReturnValue(true)
  act(() => void window.dispatchEvent(new Event('online')))
  expect(button()).toHaveTextContent('3 planes overhead')
  onLine.mockRestore()
})
