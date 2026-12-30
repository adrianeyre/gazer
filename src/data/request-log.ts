import { backOffMs, LONGEST_RETRY_AFTER_MS, type SourceError } from './source.ts'
import type { Store } from './store.ts'

/** What Gazer remembers about asking a source, so that a reload cannot make it ask too soon. */
export interface RequestLog {
  failures: number
  /** The source is not asked again until this time. */
  nextRequestAt: number
  /** Why the last request failed, such as `HTTP 429`, or null if it worked. */
  lastError: string | null
}

export function logFailure(
  before: RequestLog | undefined,
  error: SourceError,
  limits: { firstMs: number; longestMs: number },
): RequestLog {
  const failures = (before?.failures ?? 0) + 1
  const waitMs = Math.max(error.retryAfterMs, backOffMs(failures, limits))
  return { failures, nextRequestAt: Date.now() + waitMs, lastError: error.message }
}

export function logSuccess(waitMs: number): RequestLog {
  return { failures: 0, nextRequestAt: Date.now() + waitMs, lastError: null }
}

export function isDue({ nextRequestAt }: RequestLog): boolean {
  const waitMs = nextRequestAt - Date.now()
  // No wait is ever set this long, so the device's clock must have been wrong when it was stored.
  return waitMs <= 0 || waitMs > LONGEST_RETRY_AFTER_MS
}

/**
 * Remembers one value in memory and on the device. If the device's store fails, memory still works.
 * Another tab may have written a later value, so `load` returns whichever is later.
 */
export function createMemory<T extends RequestLog>(
  store: Store,
  key: string,
  isUsable: (value: unknown) => value is T,
) {
  let mine: T | undefined
  return {
    async load(): Promise<T | undefined> {
      try {
        const stored = await store.get(key)
        if (isUsable(stored) && !(mine && mine.nextRequestAt >= stored.nextRequestAt)) mine = stored
      } catch {
        console.warn('Could not read from the browser store')
      }
      return mine
    },
    async save(value: T): Promise<void> {
      mine = value
      try {
        await store.set(key, value)
      } catch {
        console.warn('Could not write to the browser store')
      }
    },
    /** Frees the memory that the value takes, but only if the device has a copy to load again. */
    async release(): Promise<void> {
      try {
        const stored = await store.get(key)
        if (isUsable(stored) && mine && stored.nextRequestAt >= mine.nextRequestAt) mine = undefined
      } catch {
        // Without this one, a source could be asked again too soon.
      }
    },
  }
}

export function isRequestLog(value: unknown): value is RequestLog {
  return (
    typeof value === 'object' &&
    value !== null &&
    'failures' in value &&
    typeof value.failures === 'number' &&
    'nextRequestAt' in value &&
    typeof value.nextRequestAt === 'number' &&
    'lastError' in value
  )
}

/**
 * Runs one piece of work at a time under a name, across every tab and worker, so that two of them
 * cannot ask a source at the same moment. Browsers offer locks only to secure pages, so on a plain
 * `http://` network address, as when testing on a phone, the work simply runs.
 */
export async function oneAtATime<T>(name: string, work: () => Promise<T>): Promise<T> {
  const locks = globalThis.navigator?.locks as LockManager | undefined
  return locks ? locks.request(`gazer:${name}`, work) : work()
}
