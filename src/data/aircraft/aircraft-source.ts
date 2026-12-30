import {
  createMemory,
  isDue,
  isRequestLog,
  logFailure,
  logSuccess,
  oneAtATime,
  type RequestLog,
} from '../request-log.ts'
import { SourceError } from '../source.ts'
import type { Store } from '../store.ts'
import type { Aircraft, AircraftRange } from './aircraft.ts'
import { gridSquareCentre, queryRadiusNm, type GridSquare } from './grid-square.ts'
import type { AircraftProvider } from './provider.ts'

const LONGEST_WAIT_MS = 10 * 60_000

/** What is known about the source, whether or not it answered this time. */
export interface AircraftSourceState {
  /** When it last sent aircraft, for any square, or null if it never has. */
  lastFetchedAt: number | null
  /** How many more requests it will accept today, or null if it has not said. */
  quotaRemaining: number | null
}

interface AircraftLog extends RequestLog, AircraftSourceState {
  /** Whether there are no requests left until `nextRequestAt`. */
  isQuotaUsedUp: boolean
}

export type AircraftResult = AircraftSourceState & { source: string } & (
    | { status: 'ok'; fetchedAt: number; aircraft: Aircraft[] }
    | {
        status: 'unavailable'
        retryAt: number
        /** Null if the source works but was asked a moment ago. */
        lastError: string | null
        /** Whether the day's requests are used up, in which case `retryAt` is when more can be made. */
        isQuotaUsedUp: boolean
      }
  )

const NEVER_ASKED: AircraftLog = {
  failures: 0,
  nextRequestAt: 0,
  lastError: null,
  lastFetchedAt: null,
  quotaRemaining: null,
  isQuotaUsedUp: false,
}

/**
 * Gets the aircraft around a Grid Square, never around an exact position (ADR-0004). It refuses to
 * ask the source again too soon after an answer or an error, even after a reload.
 */
export function createAircraftSource(provider: AircraftProvider, store: Store) {
  const { name, shortestIntervalMs } = provider
  const memory = createMemory(store, `aircraft:${name}`, isAircraftLog)
  const underway = new Map<string, Promise<AircraftResult>>()

  /** Calls for the same square and range at the same moment share one request. */
  function getAircraft(square: GridSquare, range: AircraftRange): Promise<AircraftResult> {
    const key = `${range}:${square}`
    let request = underway.get(key)
    if (!request) {
      request = oneAtATime(`aircraft:${name}`, () => ask(square, range)).finally(() =>
        underway.delete(key),
      )
      underway.set(key, request)
    }
    return request
  }

  async function ask(square: GridSquare, range: AircraftRange): Promise<AircraftResult> {
    const log = (await memory.load()) ?? NEVER_ASKED
    if (!isDue(log)) return unavailable(log)
    // Saved before asking too, in case the page is reloaded while it waits for the answer.
    await memory.save({
      ...log,
      nextRequestAt: Date.now() + shortestIntervalMs,
      isQuotaUsedUp: false,
    })
    try {
      const { aircraft, quotaRemaining, quotaResetsAt } = await provider.fetchAircraft({
        ...gridSquareCentre(square),
        radiusNm: queryRadiusNm(square, range),
      })
      const fetchedAt = Date.now()
      const isQuotaUsedUp = quotaRemaining === 0 && quotaResetsAt !== null
      const waitMs = isQuotaUsedUp ? quotaResetsAt - fetchedAt : 0
      await memory.save({
        ...logSuccess(Math.max(shortestIntervalMs, waitMs)),
        lastFetchedAt: fetchedAt,
        quotaRemaining,
        isQuotaUsedUp,
      })
      return {
        status: 'ok',
        source: name,
        fetchedAt,
        lastFetchedAt: fetchedAt,
        aircraft,
        quotaRemaining,
      }
    } catch (error) {
      if (!(error instanceof SourceError)) throw error
      const { isQuotaUsedUp } = error
      const failed = {
        ...logFailure(log, error, { firstMs: shortestIntervalMs, longestMs: LONGEST_WAIT_MS }),
        lastFetchedAt: log.lastFetchedAt,
        quotaRemaining: isQuotaUsedUp ? 0 : log.quotaRemaining,
        isQuotaUsedUp,
      }
      await memory.save(failed)
      return unavailable(failed)
    }
  }

  function unavailable(log: AircraftLog): AircraftResult {
    const { nextRequestAt: retryAt, lastError, lastFetchedAt, quotaRemaining, isQuotaUsedUp } = log
    return {
      status: 'unavailable',
      source: name,
      retryAt,
      lastError,
      lastFetchedAt,
      quotaRemaining,
      isQuotaUsedUp,
    }
  }

  return { getAircraft }
}

function isAircraftLog(value: unknown): value is AircraftLog {
  return (
    isRequestLog(value) &&
    'lastFetchedAt' in value &&
    'quotaRemaining' in value &&
    'isQuotaUsedUp' in value
  )
}
