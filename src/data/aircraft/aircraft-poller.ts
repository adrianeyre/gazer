import type { AircraftResult, createAircraftSource } from './aircraft-source.ts'
import { POLLING } from './aircraft-settings.ts'
import type { AircraftRange } from './aircraft.ts'
import type { GridSquare } from './grid-square.ts'

/** Timers stop while a computer sleeps, so a long wait is checked against the clock this often. */
const LONGEST_TIMER_MS = 60_000

/** Never ask in a tight loop, whatever the source says. */
const SHORTEST_WAIT_MS = 1000

interface Options {
  getAircraft: ReturnType<typeof createAircraftSource>['getAircraft']
  /** Given each answer for the square being watched, including that there is none. */
  onResult: (result: AircraftResult, range: AircraftRange) => void
}

/**
 * Asks for the aircraft around one Grid Square again and again while someone is watching. The source
 * itself refuses to be asked too often, so this may be told to stop and start at any time.
 */
export function createAircraftPoller({ getAircraft, onResult }: Options) {
  let square: GridSquare | null = null
  let isWatching = false
  let range: AircraftRange = 'sky'
  /** When to ask next, for each range. */
  let nextAt = { sky: 0, globe: 0 }
  let isAsking = false
  let timer: ReturnType<typeof setTimeout> | undefined
  /** Time spent watching before `watchingSince`. Hiding or moving does not start it again. */
  let watchedMs = 0
  let watchingSince = 0

  /** Without a square, there is nothing to ask for. */
  function watch(
    newSquare: GridSquare | null,
    shouldWatch: boolean,
    newRange: AircraftRange = 'sky',
  ) {
    const now = Date.now()
    const willWatch = shouldWatch && newSquare !== null
    const isNew = newSquare !== square || (willWatch && !isWatching)
    if (isWatching) watchedMs += now - watchingSince
    watchingSince = now
    const isOtherRange = newRange !== range
    square = newSquare
    range = newRange
    isWatching = willWatch
    // A new square, or coming back after a break, cannot wait for the next turn.
    if (isNew) nextAt = { sky: 0, globe: 0 }
    if (isNew || isOtherRange) check()
    if (!isWatching) clearTimeout(timer)
  }

  function check() {
    clearTimeout(timer)
    if (!isWatching || square === null || isAsking) return
    const waitMs = nextAt[range] - Date.now()
    if (waitMs > 0) timer = setTimeout(check, Math.min(waitMs, LONGEST_TIMER_MS))
    else void ask(square, range)
  }

  async function ask(asked: GridSquare, askedRange: AircraftRange) {
    const askedAt = Date.now()
    isAsking = true
    let result: AircraftResult
    try {
      result = await getAircraft(asked, askedRange)
    } finally {
      isAsking = false
    }
    // If the Observer has moved meanwhile, the answer is for the wrong place.
    if (asked === square) {
      const next =
        result.status === 'ok'
          ? askedAt + intervalMs()
          : Math.max(result.retryAt, Date.now() + SHORTEST_WAIT_MS)
      nextAt[askedRange] = next
      // The Globe View's range covers all of the Sky View's, so going back need not cost a request.
      if (askedRange === 'globe' && result.status === 'ok') nextAt.sky = next
      onResult(result, askedRange)
    }
    check()
  }

  function intervalMs(): number {
    const totalMs = watchedMs + (isWatching ? Date.now() - watchingSince : 0)
    return totalMs < POLLING.fastForMs ? POLLING.fastIntervalMs : POLLING.slowIntervalMs
  }

  return { watch }
}
