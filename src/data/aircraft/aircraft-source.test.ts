import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createFakeStore } from '../fake-store.ts'
import { SourceError } from '../source.ts'
import type { Store } from '../store.ts'
import { createAircraftSource } from './aircraft-source.ts'
import type { AircraftRange } from './aircraft.ts'
import { gridSquareCentre, toGridSquare } from './grid-square.ts'
import type { AircraftAnswer, AircraftProvider } from './provider.ts'

const START = new Date('2026-12-29T12:00:00.000Z').getTime()
const MIDNIGHT = new Date('2026-12-30T00:00:00.000Z').getTime()
const SECOND = 1000
const EXACT = { latitude: 51.5007, longitude: -0.1246 }
const SQUARE = toGridSquare(EXACT)

const fetchAircraft = vi.fn<AircraftProvider['fetchAircraft']>()

beforeEach(() => {
  vi.useFakeTimers({ now: START })
  fetchAircraft
    .mockReset()
    .mockResolvedValue({ aircraft: [], quotaRemaining: 95, quotaResetsAt: MIDNIGHT })
})
afterEach(() => vi.useRealTimers())

/** Each call stands for loading the page, so only the store is kept from the one before. */
function loadPage(store: Store = createFakeStore()) {
  const provider = { name: 'Test', shortestIntervalMs: 10 * SECOND, fetchAircraft }
  const { getAircraft } = createAircraftSource(provider, store)
  return (range: AircraftRange = 'sky') => getAircraft(SQUARE, range)
}

test('asks around the centre of the square, never the exact position', async () => {
  expect(await loadPage()()).toEqual({
    status: 'ok',
    source: 'Test',
    fetchedAt: START,
    lastFetchedAt: START,
    aircraft: [],
    quotaRemaining: 95,
  })
  const [query] = fetchAircraft.mock.calls[0] ?? []
  expect(query).toEqual({ ...gridSquareCentre(SQUARE), radiusNm: 65 })
  expect(query?.latitude).not.toBe(EXACT.latitude)
})

test('the Globe View asks for 100 nautical miles, the most allowed', async () => {
  await loadPage()('globe')
  expect(fetchAircraft.mock.calls[0]?.[0].radiusNm).toBe(100)
})

test('the source is not asked twice in its shortest interval, even after a reload', async () => {
  const store = createFakeStore()
  await loadPage(store)()
  vi.advanceTimersByTime(10 * SECOND - 1)
  expect(await loadPage(store)()).toEqual({
    status: 'unavailable',
    source: 'Test',
    retryAt: START + 10 * SECOND,
    lastError: null,
    lastFetchedAt: START,
    quotaRemaining: 95,
    isQuotaUsedUp: false,
  })
  vi.advanceTimersByTime(1)
  expect(await loadPage(store)()).toMatchObject({ status: 'ok' })
  expect(fetchAircraft).toHaveBeenCalledTimes(2)
})

test('a page reloaded while it waits for an answer does not ask again at once', async () => {
  const store = createFakeStore()
  const answer = Promise.withResolvers<AircraftAnswer>()
  fetchAircraft.mockReturnValueOnce(answer.promise)
  const first = loadPage(store)()
  await vi.advanceTimersByTimeAsync(3 * SECOND)
  expect(await loadPage(store)()).toMatchObject({ retryAt: START + 10 * SECOND, lastError: null })
  expect(fetchAircraft).toHaveBeenCalledTimes(1)
  answer.resolve({ aircraft: [], quotaRemaining: 95, quotaResetsAt: MIDNIGHT })
  await first
})

test('calls at the same moment share one request', async () => {
  const get = loadPage()
  const answers = await Promise.all([get(), get()])
  expect(answers).toMatchObject([{ status: 'ok' }, { status: 'ok' }])
  expect(fetchAircraft).toHaveBeenCalledTimes(1)
})

describe('after an error', () => {
  test('the wait doubles each time, up to 10 minutes, and ends when the source works', async () => {
    fetchAircraft.mockRejectedValue(new SourceError('HTTP 500'))
    const store = createFakeStore()
    for (const seconds of [10, 20, 40, 80, 160, 320, 600, 600]) {
      // oxlint-disable-next-line no-await-in-loop -- each request depends on the one before
      expect(await loadPage(store)()).toMatchObject({
        status: 'unavailable',
        retryAt: Date.now() + seconds * SECOND,
        lastError: 'HTTP 500',
      })
      vi.advanceTimersByTime(seconds * SECOND)
    }
    fetchAircraft.mockResolvedValue({ aircraft: [], quotaRemaining: 1, quotaResetsAt: MIDNIGHT })
    expect(await loadPage(store)()).toMatchObject({ status: 'ok' })
  })

  test('Retry-After is honoured, as when the 100 requests a day are used up', async () => {
    const hours = 14 * 3600 * SECOND
    fetchAircraft.mockRejectedValue(new SourceError('HTTP 429', hours))
    const store = createFakeStore()
    await loadPage(store)()
    vi.advanceTimersByTime(hours - 1)
    expect(await loadPage(store)()).toMatchObject({ retryAt: START + hours })
    expect(fetchAircraft).toHaveBeenCalledTimes(1)
  })
})

describe('once the day’s requests are used up', () => {
  test('the last answer is given, and then nothing is asked until the reset, even after a reload', async () => {
    fetchAircraft.mockResolvedValue({ aircraft: [], quotaRemaining: 0, quotaResetsAt: MIDNIGHT })
    const store = createFakeStore()
    expect(await loadPage(store)()).toMatchObject({ status: 'ok', quotaRemaining: 0 })
    vi.setSystemTime(MIDNIGHT - 1)
    expect(await loadPage(store)()).toMatchObject({
      status: 'unavailable',
      retryAt: MIDNIGHT,
      isQuotaUsedUp: true,
      quotaRemaining: 0,
    })
    expect(fetchAircraft).toHaveBeenCalledTimes(1)
    vi.setSystemTime(MIDNIGHT)
    await loadPage(store)()
    expect(fetchAircraft).toHaveBeenCalledTimes(2)
  })

  test('a refusal says so too, as when another device on the network used them', async () => {
    fetchAircraft.mockRejectedValue(new SourceError('HTTP 429', MIDNIGHT - START, true))
    expect(await loadPage()()).toMatchObject({
      status: 'unavailable',
      retryAt: MIDNIGHT,
      isQuotaUsedUp: true,
      quotaRemaining: 0,
    })
  })
})

test('a mistake in our own code is not hidden', async () => {
  fetchAircraft.mockRejectedValue(new TypeError('bug'))
  await expect(loadPage()()).rejects.toThrow('bug')
})
