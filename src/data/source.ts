// No quota that Gazer relies on lasts longer than a day, so a longer wait is a mistake.
export const LONGEST_RETRY_AFTER_MS = 24 * 60 * 60 * 1000

/** Limits on how fast to ask end sooner than this, so a longer wait means the quota is used up. */
const LONGEST_RATE_LIMIT_MS = 60_000

/** A data source refused, failed, or sent something unusable. */
export class SourceError extends Error {
  override name = 'SourceError'
  readonly retryAfterMs: number
  /** Whether there are no requests left until `retryAfterMs` has passed. */
  readonly isQuotaUsedUp: boolean

  /** `reason` may be logged, so it must never hold a web address, a position or any received data. */
  constructor(reason: string, retryAfterMs = 0, isQuotaUsedUp = false) {
    super(reason)
    this.retryAfterMs = retryAfterMs
    this.isQuotaUsedUp = isQuotaUsedUp
  }
}

export interface SourceResponse {
  text: string
  /** How many more requests the source will accept in its current period, or null if it did not say. */
  quotaRemaining: number | null
  /** When that period ends, or null if it did not say. */
  quotaResetsAt: number | null
}

/** Fetches text from a data source. Anything but a 200 in good time is a SourceError. */
export async function fetchFromSource(
  url: string,
  { timeoutMs }: { timeoutMs: number },
): Promise<SourceResponse> {
  try {
    // No headers are added, because an unusual one would cost a preflight request each time.
    const response = await fetch(url, {
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      // A redirect means the address is out of date. CelesTrak asks for it to be treated as an error.
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
    })
    const quotaRemaining = readWholeNumber(response.headers.get('X-RateLimit-Remaining'))
    const resetSeconds = readWholeNumber(response.headers.get('X-RateLimit-Reset'))
    const resetMs = resetSeconds && Math.min(resetSeconds * 1000, LONGEST_RETRY_AFTER_MS)
    if (response.status !== 200) {
      const retryAfterMs = Math.max(
        readRetryAfter(response.headers.get('Retry-After')),
        quotaRemaining === 0 ? (resetMs ?? 0) : 0,
      )
      await response.body?.cancel().catch(() => {})
      const isQuotaUsedUp = response.status === 429 && retryAfterMs > LONGEST_RATE_LIMIT_MS
      throw new SourceError(`HTTP ${response.status}`, retryAfterMs, isQuotaUsedUp)
    }
    return {
      text: await response.text(),
      quotaRemaining,
      quotaResetsAt: resetMs === null ? null : Date.now() + resetMs,
    }
  } catch (error) {
    if (error instanceof SourceError) throw error
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    throw new SourceError(timedOut ? 'timed out' : 'network error')
  }
}

function readWholeNumber(value: string | null): number | null {
  return value !== null && /^\d+$/.test(value) ? Number(value) : null
}

/** `Retry-After` is either a number of seconds or a date. */
function readRetryAfter(value: string | null): number {
  if (value === null) return 0
  const waitMs = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now()
  return Number.isNaN(waitMs) ? 0 : Math.min(Math.max(waitMs, 0), LONGEST_RETRY_AFTER_MS)
}

/** How long to wait after a number of failures in a row: `firstMs`, then double each time. */
export function backOffMs(
  failures: number,
  { firstMs, longestMs }: { firstMs: number; longestMs: number },
): number {
  return Math.min(firstMs * 2 ** (failures - 1), longestMs)
}
