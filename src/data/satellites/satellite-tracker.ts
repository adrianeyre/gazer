import type { Place } from '../../astro/place.ts'
import type { SightAnswer, SightRequest } from './messages.ts'
import { readBetween, type SightingReader } from './sightings.ts'

/**
 * How far apart, in the Observer's time, the worker works out positions. Even across the longest, the
 * curve between two of them is within a kilometre of the true path.
 */
const SHORTEST_STEP_MS = 5000
export const LONGEST_STEP_MS = 300_000

/**
 * A clock faster than this passes the longest step in under a sixtieth of a second, so there is no
 * time to draw what the worker finds. It would only keep the worker from tracing a trail.
 */
const FASTEST_SPEED = LONGEST_STEP_MS / (1000 / 60)

/** Enough to stay ahead. More would only queue up in a worker that is falling behind. */
const MOST_WAITING = 4

/**
 * Follows one slice of the satellites smoothly between the few times that the worker works out. `ask`
 * sends a request to the worker, and each answer goes to `receive`.
 */
export function createSatelliteTracker(ask: (request: Omit<SightRequest, 'slice'>) => void) {
  let place: Place | null = null
  /** Goes up whenever the answers so far stop being right. */
  let round = 0
  let answers = new Map<number, Float32Array>()
  let waiting = new Set<number>()
  let wanted: number[] = []

  function reset() {
    round += 1
    answers = new Map()
    waiting = new Set()
    wanted = []
  }

  /** Takes an answer. Returns false if it came too late to be of use. */
  function receive({ round: answered, time, sightings }: SightAnswer): boolean {
    if (answered !== round) return false
    waiting.delete(time)
    if (!wanted.includes(time)) return false
    answers.set(time, sightings)
    return true
  }

  /**
   * Where the satellites are, or null until the worker has answered. It also asks the worker for
   * whatever is needed next. `speed` is how fast the clock runs, where 1 is normal.
   */
  function find(observer: Place, time: number, speed: number): SightingReader | null {
    if (observer !== place) {
      place = observer
      reset()
    }
    if (Math.abs(speed) > FASTEST_SPEED) return null
    const step = Math.min(LONGEST_STEP_MS, Math.max(SHORTEST_STEP_MS, Math.abs(speed) * 1000))
    const before = Math.floor(time / step) * step
    wanted = [before, before + step]
    if (speed !== 0) wanted.push(speed > 0 ? before + 2 * step : before - step)
    for (const at of wanted) {
      if (answers.has(at) || waiting.has(at) || waiting.size >= MOST_WAITING) continue
      waiting.add(at)
      ask({ type: 'sight', round, place, time: at })
    }
    // Until the answers for a new step are in, those for the last one may still do.
    if (answers.has(before) && answers.has(before + step)) {
      for (const at of answers.keys()) if (!wanted.includes(at)) answers.delete(at)
    }
    return between(answers, time)
  }

  return { find, receive }
}

function between(answers: ReadonlyMap<number, Float32Array>, time: number): SightingReader | null {
  const times = [...answers.keys()]
  const from = Math.max(...times.filter((at) => at <= time))
  const to = Math.min(...times.filter((at) => at > time))
  const [start, end] = [answers.get(from), answers.get(to)]
  if (!start || !end || to - from > LONGEST_STEP_MS) return null
  return readBetween({
    start,
    end,
    seconds: (to - from) / 1000,
    amount: (time - from) / (to - from),
  })
}
