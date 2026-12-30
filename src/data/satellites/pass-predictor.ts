import type { Place } from '../../astro/place.ts'
import type { PassAnswer, PassRequest } from './messages.ts'
import type { Prediction, VisiblePass } from './visible-passes.ts'

const HOUR_MS = 3_600_000
/** How long a prediction is used before a new one looks further ahead. */
const RENEW_AFTER_MS = 2 * HOUR_MS

/** The Visible Passes of several satellites together. */
export interface AllPasses {
  /** The soonest first. */
  passes: readonly VisiblePass[]
  /** How far ahead all of them have been looked for. */
  until: number
  /** Whether the worker has answered for every satellite. */
  isDone: boolean
}

/**
 * Knows the Visible Passes that the worker has found for one Observer, and asks for the rest. `ask`
 * sends a request to the worker, and each answer goes to `receive`. It asks about one satellite at a
 * time, so that the worker can keep the satellites in the sky moving in between.
 */
export function createPassPredictor(ask: (request: PassRequest) => void) {
  let place: Place | null = null
  let known = new Map<number, Prediction>()
  /** Every pass in `known`, in order, or null when that needs doing again. */
  let sorted: VisiblePass[] | null = null
  let queue: number[] = []
  let waitingFor: number | null = null
  /** Goes up whenever answers to earlier requests stop being right. */
  let round = 0

  function reset() {
    round += 1
    known = new Map()
    sorted = null
    queue = []
    waitingFor = null
  }

  function watch(observer: Place) {
    if (observer === place) return
    place = observer
    reset()
  }

  /** `now` is the present time, whatever the clock says. */
  function askNext(now: number) {
    if (waitingFor !== null || !place) return
    const next = queue.shift()
    if (next === undefined) return
    waitingFor = next
    // The worker remembers the nights after a time, so give it the same one for every satellite.
    const from = Math.floor(now / HOUR_MS) * HOUR_MS
    ask({ type: 'predict', round, catalogueNumber: next, place, from })
  }

  function isDue(catalogueNumber: number, now: number): boolean {
    if (catalogueNumber === waitingFor) return false
    const prediction = known.get(catalogueNumber)
    return !prediction || Math.abs(now - prediction.from) > RENEW_AFTER_MS
  }

  /** Takes an answer. Returns false if it is no longer of use. */
  function receive({ round: answered, prediction }: PassAnswer, now: number): boolean {
    if (answered !== round) return false
    waitingFor = null
    known.set(prediction.catalogueNumber, prediction)
    sorted = null
    askNext(now)
    return true
  }

  /** The Visible Passes of one satellite, or null until they are known. It goes before any others. */
  function find(catalogueNumber: number, observer: Place, now: number): Prediction | null {
    watch(observer)
    if (isDue(catalogueNumber, now)) {
      queue = [catalogueNumber, ...queue.filter((other) => other !== catalogueNumber)]
      askNext(now)
    }
    const prediction = known.get(catalogueNumber)
    if (!prediction) return null
    return { ...prediction, passes: prediction.passes.filter(({ end }) => end.time > now) }
  }

  /** The Visible Passes of all of these satellites. They are asked about in this order. */
  function findAll(catalogueNumbers: readonly number[], observer: Place, now: number): AllPasses {
    watch(observer)
    const queued = new Set(queue)
    queue.push(...catalogueNumbers.filter((one) => !queued.has(one) && isDue(one, now)))
    askNext(now)
    const wanted = new Set(catalogueNumbers)
    sorted ??= [...known.values()]
      .flatMap(({ passes }) => passes)
      .toSorted((a, b) => a.start.time - b.start.time)
    const predictions = catalogueNumbers.flatMap((one) => known.get(one) ?? [])
    return {
      passes: sorted.filter((one) => one.end.time > now && wanted.has(one.catalogueNumber)),
      until: Math.min(...predictions.map(({ until }) => until)),
      isDone: predictions.length === catalogueNumbers.length,
    }
  }

  return { find, findAll, receive, reset }
}
