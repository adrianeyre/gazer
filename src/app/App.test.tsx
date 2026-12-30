import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import WebGL from 'three/addons/capabilities/WebGL.js'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useAircraftStore } from '../store/aircraft-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useGraphicsStore } from '../store/graphics-store.ts'
import { useNoticeStore } from '../store/notice-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { useSatelliteStore } from '../store/satellite-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { useViewStore } from '../store/view-store.ts'
import { App } from './App.tsx'

const NOW = new Date('2026-12-29T18:00:00Z').getTime()
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }

// Drawing needs a real browser, and `e2e` has one.
vi.mock('../scene/SkyView.tsx', () => ({ SkyView: () => <main>The sky</main> }))

/** A worker that never answers. */
class SilentWorker {
  postMessage() {}
  addEventListener() {}
  terminate() {}
}
/** Every source is down, unless a test says otherwise. */
const fetch = vi.fn<typeof globalThis.fetch>()

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true })
  vi.stubGlobal('Worker', SilentWorker)
  fetch.mockReset().mockRejectedValue(new TypeError('Failed to fetch'))
  vi.stubGlobal('fetch', fetch)
  useGraphicsStore.setState({ status: 'missing' })
  useClockStore.getState().returnToLive()
})

afterEach(() => {
  act(() => {
    useSelectionStore.getState().clear()
    useObserverStore.getState().forgetPlace()
    useViewStore.getState().choose('sky')
    useNoticeStore.setState({ closed: [] })
  })
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
const message = () => screen.queryByRole('heading', { name: 'The picture has stopped' })
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))

test('a browser without WebGL gets a friendly message, and everything but the picture', async () => {
  useObserverStore.getState().choosePlace(GREENWICH)
  render(<App />)

  expect(screen.getByRole('heading', { name: 'Gazer can’t draw the sky here' })).toBeVisible()
  expect(screen.getByText(/Try updating your browser/)).toBeVisible()
  expect(screen.getByText(/Everything but the picture still works/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Search' })).toBeVisible()

  await user().click(screen.getByRole('button', { name: 'What’s overhead' }))
  const list = screen.getByRole('dialog', { name: 'What’s overhead' })
  await user().click(within(list).getByRole('button', { name: /^Saturn/ }))
  expect(screen.getByRole('region', { name: 'Saturn' })).toBeVisible()
})

test('when the picture is lost, it says so and can be tried again', async () => {
  vi.spyOn(WebGL, 'isWebGL2Available').mockReturnValue(true)
  useObserverStore.getState().choosePlace(GREENWICH)
  useGraphicsStore.setState({ status: 'working' })
  render(<App />)
  expect(screen.getByText('The sky')).toBeVisible()
  expect(message()).toBeNull()

  act(() => useGraphicsStore.getState().lose())
  expect(message()).toBeVisible()
  expect(screen.getByText(/Everything else still works/)).toBeVisible()
  await user().click(screen.getByRole('button', { name: 'Try again' }))
  expect(message()).toBeNull()

  // The browser may also give it back by itself.
  act(() => useGraphicsStore.getState().lose())
  act(() => useGraphicsStore.getState().restore())
  expect(message()).toBeNull()
})

test('the list stays open if the picture comes back while someone is reading it', async () => {
  vi.spyOn(WebGL, 'isWebGL2Available').mockReturnValue(true)
  useObserverStore.getState().choosePlace(GREENWICH)
  useGraphicsStore.setState({ status: 'working' })
  render(<App />)
  act(() => useGraphicsStore.getState().lose())
  await user().click(screen.getByRole('button', { name: 'What’s overhead' }))
  act(() => useGraphicsStore.getState().restore())
  expect(message()).toBeNull()
  expect(screen.getByRole('dialog', { name: 'What’s overhead' })).toBeVisible()
})

test('trying again changes nothing while the browser still refuses', async () => {
  vi.spyOn(WebGL, 'isWebGL2Available').mockReturnValue(false)
  useGraphicsStore.setState({ status: 'lost' })
  useObserverStore.getState().choosePlace(GREENWICH)
  render(<App />)
  await user().click(screen.getByRole('button', { name: 'Try again' }))
  expect(message()).toBeVisible()
})

test('with every source down at once, each says so once and the rest still works', async () => {
  useObserverStore.getState().choosePlace(GREENWICH)
  render(<App />)
  await wait(2000)

  expect(fetch).toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Status: Planes unavailable' })).toBeVisible()
  expect(screen.getAllByText(/^Satellites can’t be loaded/)).toHaveLength(1)

  // Hours of failing add nothing, and are not read out again.
  const satellites = screen.getByText(/^Satellites can’t be loaded/)
  const changes = new MutationObserver(() => {})
  for (const region of screen.getAllByRole('status')) {
    changes.observe(region, { childList: true, characterData: true, subtree: true })
  }
  await wait(20 * 60_000)
  expect(changes.takeRecords().filter(({ target }) => satellites.contains(target))).toEqual([])
  expect(screen.getAllByText(/^Satellites can’t be loaded/)).toHaveLength(1)

  await user().click(screen.getByRole('button', { name: 'Search' }))
  await user().type(screen.getByRole('combobox', { name: 'Name or callsign' }), 'Jupiter')
  await user().click(screen.getByRole('option', { name: /^Jupiter/ }))
  expect(screen.getByRole('region', { name: 'Jupiter' })).toHaveTextContent(/million km/)
})

test('planes keep coming while satellites are down', async () => {
  // By then, any wait that the last test's failures left behind is over.
  vi.setSystemTime(NOW + 60 * 60_000)
  fetch.mockImplementation(async (url) => {
    if (typeof url !== 'string' || !url.startsWith('https://avioadsb.org'))
      throw new TypeError('Failed to fetch')
    const plane = {
      hex: 'abc123',
      flight: 'TEST1',
      lat: 51.6,
      lon: 0,
      alt_baro: 30_000,
      seen_pos: 0,
    }
    return new Response(JSON.stringify({ ac: [plane] }))
  })
  useObserverStore.getState().choosePlace({ ...GREENWICH, latitude: 51.5 })
  render(<App />)
  await wait(12_000)
  expect(useAircraftStore.getState().tracks.size).toBe(1)
  expect(screen.getByRole('button', { name: 'Status: 1 plane overhead' })).toBeVisible()
  expect(useSatelliteStore.getState().isUnavailable).toBe(true)
})

test('the clock runs for as long as the app is on screen', async () => {
  const { unmount } = render(<App />)
  await wait(5000)
  const seconds = useClockStore.getState().time.getTime() - NOW
  expect(seconds).toBeGreaterThanOrEqual(5000)

  unmount()
  await wait(5000)
  expect(useClockStore.getState().time.getTime() - NOW).toBe(seconds)
})
