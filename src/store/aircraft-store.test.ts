import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { makeAircraft } from '../data/aircraft/aircraft.fixture.ts'
import { createAircraftSource } from '../data/aircraft/aircraft-source.ts'
import { gridSquareCentre, toGridSquare } from '../data/aircraft/grid-square.ts'
import type { AircraftAnswer, AircraftProvider } from '../data/aircraft/provider.ts'
import { createFakeStore } from '../data/fake-store.ts'
import { SourceError } from '../data/source.ts'
import { hasCoverage, startAircraft, useAircraftStore } from './aircraft-store.ts'
import { useClockStore } from './clock-store.ts'
import { useObserverStore } from './observer-store.ts'
import { useViewStore } from './view-store.ts'

const START = new Date('2026-12-29T12:00:00.000Z').getTime()
const SECOND = 1000
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
const PARIS = { name: 'Paris', latitude: 48.857, longitude: 2.352, heightKm: 0 }

const fetchAircraft = vi.fn<AircraftProvider['fetchAircraft']>()
let stop = () => {}

beforeEach(() => {
  vi.useFakeTimers({ now: START })
  useClockStore.getState().returnToLive()
  useObserverStore.getState().choosePlace(GREENWICH)
  fetchAircraft.mockReset().mockResolvedValue({
    aircraft: [makeAircraft()],
    quotaRemaining: 60,
    quotaResetsAt: START + 12 * 3600 * SECOND,
  })
})

afterEach(() => {
  stop()
  useViewStore.getState().choose('sky')
  useClockStore.getState().returnToLive()
  useObserverStore.getState().forgetPlace()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function start() {
  const provider = { name: 'Test', shortestIntervalMs: 10 * SECOND, fetchAircraft }
  stop = startAircraft(createAircraftSource(provider, createFakeStore()))
}

const wait = (seconds: number) => vi.advanceTimersByTimeAsync(seconds * SECOND)

function setHidden(isHidden: boolean) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(isHidden ? 'hidden' : 'visible')
  document.dispatchEvent(new Event('visibilitychange'))
}

test('gets the aircraft around the centre of the Grid Square', async () => {
  start()
  await wait(0)
  expect(fetchAircraft.mock.calls[0]?.[0]).toMatchObject(gridSquareCentre(toGridSquare(GREENWICH)))
  const { tracks, ...rest } = useAircraftStore.getState()
  expect([...tracks.keys()]).toEqual(['abc123'])
  expect(rest).toEqual({
    answeredAt: START,
    answeredRange: 'sky',
    lastFetchedAt: START,
    quotaRemaining: 60,
    problem: null,
  })
})

test('asks for the range of the open view, and knows which range it has', async () => {
  start()
  await wait(0)
  expect(hasCoverage(useAircraftStore.getState(), 'sky', Date.now())).toBe(true)
  // An answer for the sky says nothing about the rest of the globe's range.
  expect(hasCoverage(useAircraftStore.getState(), 'globe', Date.now())).toBe(false)

  useViewStore.getState().choose('globe')
  await wait(10)
  expect(fetchAircraft.mock.calls.at(-1)?.[0].radiusNm).toBe(100)
  expect(useAircraftStore.getState().answeredRange).toBe('globe')
  for (const range of ['sky', 'globe'] as const) {
    expect(hasCoverage(useAircraftStore.getState(), range, Date.now())).toBe(true)
    expect(hasCoverage(useAircraftStore.getState(), range, Date.now() + 200 * SECOND)).toBe(false)
  }
})

test('starting twice, as React does in development, shares one request', async () => {
  const provider = { name: 'Test', shortestIntervalMs: 10 * SECOND, fetchAircraft }
  const source = createAircraftSource(provider, createFakeStore())
  startAircraft(source)()
  stop = startAircraft(source)
  await wait(0)
  expect(fetchAircraft).toHaveBeenCalledTimes(1)
  expect(useAircraftStore.getState().tracks.size).toBe(1)
})

test('asks for nothing until a place is chosen', async () => {
  useObserverStore.getState().forgetPlace()
  start()
  await wait(120)
  expect(fetchAircraft).not.toHaveBeenCalled()
  useObserverStore.getState().choosePlace(GREENWICH)
  await wait(0)
  expect(fetchAircraft).toHaveBeenCalledTimes(1)
})

test('stops while the page is hidden, and starts again at once', async () => {
  start()
  await wait(5)
  setHidden(true)
  await wait(300)
  expect(fetchAircraft).toHaveBeenCalledTimes(1)
  setHidden(false)
  await wait(0)
  expect(fetchAircraft).toHaveBeenCalledTimes(2)
})

test('stops while the Solar System View is open, which has no aircraft', async () => {
  start()
  await wait(0)
  useViewStore.getState().choose('solar')
  await wait(300)
  expect(fetchAircraft).toHaveBeenCalledTimes(1)
  useViewStore.getState().choose('sky')
  await wait(0)
  expect(fetchAircraft).toHaveBeenCalledTimes(2)
})

test('stops while the clock is Scrubbed, and starts again only when both are over', async () => {
  start()
  await wait(5)
  useClockStore.getState().jump(new Date(START - 3600 * SECOND))
  await wait(100)
  setHidden(true)
  useClockStore.getState().returnToLive()
  await wait(100)
  expect(fetchAircraft).toHaveBeenCalledTimes(1)
  setHidden(false)
  await wait(0)
  expect(fetchAircraft).toHaveBeenCalledTimes(2)
})

test('moving to another square drops the old aircraft at once and gets the new ones', async () => {
  start()
  await wait(20)
  const answer = Promise.withResolvers<AircraftAnswer>()
  fetchAircraft.mockReturnValueOnce(answer.promise)
  useObserverStore.getState().choosePlace(PARIS)
  expect(useAircraftStore.getState()).toMatchObject({ tracks: new Map(), answeredAt: null })
  await wait(1)
  expect(fetchAircraft.mock.calls[1]?.[0]).toMatchObject(gridSquareCentre(toGridSquare(PARIS)))
  const aircraft = [makeAircraft({ id: 'def456' })]
  answer.resolve({ aircraft, quotaRemaining: 59, quotaResetsAt: null })
  await wait(0)
  expect([...useAircraftStore.getState().tracks.keys()]).toEqual(['def456'])
})

test('moving within the square keeps the aircraft', async () => {
  start()
  await wait(0)
  useObserverStore.getState().choosePlace({ ...GREENWICH, latitude: 51.479 })
  await wait(0)
  expect(useAircraftStore.getState().tracks.size).toBe(1)
  expect(fetchAircraft).toHaveBeenCalledTimes(1)
})

test('an error keeps the aircraft, and the next answer clears it', async () => {
  start()
  await wait(0)
  fetchAircraft.mockRejectedValueOnce(new SourceError('HTTP 503'))
  await wait(30)
  expect(useAircraftStore.getState()).toMatchObject({
    problem: { isQuotaUsedUp: false, retryAt: START + 40 * SECOND },
    lastFetchedAt: START,
  })
  expect(useAircraftStore.getState().tracks.size).toBe(1)
  await wait(10)
  expect(useAircraftStore.getState().problem).toBeNull()
})

test('once the day’s requests are used up, the aircraft are hidden', async () => {
  start()
  await wait(0)
  fetchAircraft.mockRejectedValueOnce(new SourceError('HTTP 429', 3600 * SECOND, true))
  await wait(30)
  expect(useAircraftStore.getState()).toMatchObject({
    tracks: new Map(),
    quotaRemaining: 0,
    problem: { isQuotaUsedUp: true, retryAt: START + 3630 * SECOND },
  })
})
