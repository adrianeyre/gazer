import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createFakeStore } from '../fake-store.ts'
import { SourceError } from '../source.ts'
import { createAircraftPoller } from './aircraft-poller.ts'
import { createAircraftSource, type AircraftResult } from './aircraft-source.ts'
import { gridSquareCentre, toGridSquare } from './grid-square.ts'
import { GLOBE_VIEW_RANGE_NM, queryRadiusNm } from './grid-square.ts'
import type { AircraftAnswer, AircraftProvider } from './provider.ts'

const START = new Date('2026-12-29T12:00:00.000Z').getTime()
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const GREENWICH = toGridSquare({ latitude: 51.4779, longitude: 0 })
const PARIS = toGridSquare({ latitude: 48.857, longitude: 2.352 })

const fetchAircraft = vi.fn<AircraftProvider['fetchAircraft']>()
const answer = { aircraft: [], quotaRemaining: 50, quotaResetsAt: START + 12 * HOUR }
/** When each request was made, in seconds from the start. */
let asked: number[] = []

beforeEach(() => {
  vi.useFakeTimers({ now: START })
  asked = []
  respond(async () => answer)
})
afterEach(() => vi.useRealTimers())

function respond(how: AircraftProvider['fetchAircraft']) {
  fetchAircraft.mockReset().mockImplementation((query) => {
    asked.push((Date.now() - START) / SECOND)
    return how(query)
  })
}

function loadPage(store = createFakeStore()) {
  const provider = { name: 'Test', shortestIntervalMs: 10 * SECOND, fetchAircraft }
  const { getAircraft } = createAircraftSource(provider, store)
  const results: AircraftResult[] = []
  const { watch } = createAircraftPoller({ getAircraft, onResult: (one) => results.push(one) })
  return { watch, results }
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

test('asks every 30 seconds for 10 minutes, then every 60', async () => {
  const { watch, results } = loadPage()
  watch(GREENWICH, true)
  await wait(13 * MINUTE)
  const fast = Array.from({ length: 21 }, (_, index) => index * 30)
  expect(asked).toEqual([...fast, 660, 720, 780])
  expect(results).toHaveLength(asked.length)
})

test('stops while nobody is watching, and starts again at once', async () => {
  const { watch } = loadPage()
  watch(GREENWICH, true)
  await wait(15 * SECOND)
  watch(GREENWICH, false)
  await wait(5 * MINUTE)
  expect(asked).toEqual([0])
  watch(GREENWICH, true)
  await wait(30 * SECOND)
  expect(asked).toEqual([0, 315, 345])
})

test('a break does not start the first 10 minutes again, or use them up', async () => {
  const { watch } = loadPage()
  watch(GREENWICH, true)
  await wait(8 * MINUTE)
  watch(GREENWICH, false)
  await wait(HOUR)
  watch(GREENWICH, true)
  asked = []
  await wait(5 * MINUTE)
  const from = 68 * 60
  expect(asked.map((seconds) => seconds - from)).toEqual([0, 30, 60, 90, 120, 180, 240, 300])
})

test('never asks twice in 10 seconds, however often it is hidden, moved or reloaded', async () => {
  const store = createFakeStore()
  let { watch } = loadPage(store)
  for (let step = 0; step < 100; step += 1) {
    const isEven = step % 2 === 0
    if (step % 7 === 6) {
      watch(null, false)
      ;({ watch } = loadPage(store))
    }
    watch(step % 3 === 0 ? PARIS : GREENWICH, isEven)
    // oxlint-disable-next-line no-await-in-loop -- one after another is the point
    await wait(1300)
  }
  expect(asked.length).toBeGreaterThan(5)
  asked.slice(1).forEach((seconds, index) => {
    expect(seconds - (asked[index] ?? NaN)).toBeGreaterThanOrEqual(10)
  })
})

describe('moving to another square', () => {
  test('asks for the new one as soon as the source allows', async () => {
    const { watch } = loadPage()
    watch(GREENWICH, true)
    await wait(4 * SECOND)
    watch(PARIS, true)
    await wait(6 * SECOND)
    expect(asked).toEqual([0, 10])
    expect(fetchAircraft.mock.calls[1]?.[0]).toMatchObject(gridSquareCentre(PARIS))
  })

  test('drops an answer for the old one that comes late', async () => {
    const late = Promise.withResolvers<AircraftAnswer>()
    fetchAircraft.mockReturnValueOnce(late.promise)
    const { watch, results } = loadPage()
    watch(GREENWICH, true)
    await wait(2 * SECOND)
    watch(PARIS, true)
    late.resolve(answer)
    await wait(0)
    expect(results.filter(({ status }) => status === 'ok')).toEqual([])
    await wait(11 * SECOND)
    expect(results.filter(({ status }) => status === 'ok')).toHaveLength(1)
  })
})

const ranges = () => fetchAircraft.mock.calls.map(([{ radiusNm }]) => radiusNm)

describe('the range', () => {
  const SKY = queryRadiusNm(GREENWICH, 'sky')
  const GLOBE = GLOBE_VIEW_RANGE_NM

  test('only that of the open view is asked for', async () => {
    const { watch } = loadPage()
    watch(GREENWICH, true, 'globe')
    await wait(2 * MINUTE)
    expect(ranges()).toEqual([GLOBE, GLOBE, GLOBE, GLOBE, GLOBE])
  })

  test('opening the globe asks for the wider range as soon as the source allows', async () => {
    const { watch } = loadPage()
    watch(GREENWICH, true, 'sky')
    await wait(4 * SECOND)
    watch(GREENWICH, true, 'globe')
    await wait(36 * SECOND)
    expect(asked).toEqual([0, 10, 40])
    expect(ranges()).toEqual([SKY, GLOBE, GLOBE])
  })

  test('going back to the sky waits for the next turn, as the globe’s range covers it', async () => {
    const { watch } = loadPage()
    watch(GREENWICH, true, 'globe')
    await wait(12 * SECOND)
    watch(GREENWICH, true, 'sky')
    await wait(3 * SECOND)
    watch(GREENWICH, true, 'globe')
    await wait(3 * SECOND)
    watch(GREENWICH, true, 'sky')
    await wait(12 * SECOND)
    expect(asked).toEqual([0, 30])
    expect(ranges()).toEqual([GLOBE, SKY])
  })
})

describe('after an error', () => {
  test('waits as long as the source asks', async () => {
    respond(async () => {
      throw new SourceError('HTTP 503', 45 * SECOND)
    })
    const { watch, results } = loadPage()
    watch(GREENWICH, true)
    await wait(0)
    expect(results).toMatchObject([{ status: 'unavailable', retryAt: START + 45 * SECOND }])
    // Not even hiding and coming back asks sooner.
    watch(GREENWICH, false)
    watch(GREENWICH, true)
    await wait(45 * SECOND - 1)
    expect(asked).toEqual([0])
    await wait(1)
    expect(asked).toEqual([0, 45])
  })

  test('waits longer each time if the source does not say, then goes back to normal', async () => {
    respond(async () => {
      throw new SourceError('network error')
    })
    const { watch } = loadPage()
    watch(GREENWICH, true)
    await wait(75 * SECOND)
    expect(asked).toEqual([0, 10, 30, 70])
    asked = []
    respond(async () => answer)
    await wait(140 * SECOND)
    expect(asked).toEqual([150, 180, 210])
  })
})

test('once the day’s requests are used up, stops until the source’s reset time', async () => {
  const resetsAt = START + 8 * HOUR
  respond(async () => ({ aircraft: [], quotaRemaining: 0, quotaResetsAt: resetsAt }))
  const { watch, results } = loadPage()
  watch(GREENWICH, true)
  await wait(8 * HOUR - 1)
  expect(asked).toEqual([0])
  expect(results.at(-1)).toMatchObject({ isQuotaUsedUp: true, retryAt: resetsAt })
  await wait(1)
  expect(asked).toEqual([0, 8 * 3600])
})

test('asks at the right time after the computer sleeps, which stops timers', async () => {
  respond(async () => {
    throw new SourceError('HTTP 429', 8 * HOUR, true)
  })
  const { watch } = loadPage()
  watch(GREENWICH, true)
  await wait(MINUTE)
  // The clock moves on, but the timers do not.
  vi.setSystemTime(START + 9 * HOUR)
  await wait(MINUTE)
  expect(asked).toHaveLength(2)
})
