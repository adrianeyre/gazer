import type { TrailAnswer, TrailRequest } from './messages.ts'
import { TRAIL_ORBITS, type Trail } from './trail.ts'

/** A trail reaches this many orbits past the one before and the one after that are shown. */
const SPARE_ORBITS = TRAIL_ORBITS / 2 - 1
/** Ask for the next trail a little before the present one runs out. */
const RENEW_AFTER = 0.9 * SPARE_ORBITS
/** How far ahead to put the middle of a trail when time runs fast, in real milliseconds. */
const AHEAD_MS = 50
/** How long before it is needed to ask for the next one, in real milliseconds. */
const NOTICE_MS = 25
/** How soon to try again for a satellite that has no trail, in the Observer's time. */
const RETRY_AFTER_MS = 60_000

/**
 * Keeps the trail of one satellite long enough for the clock. `ask` sends a request to the worker, and
 * each answer goes to `receive`. The last trail stays in use until a new one comes.
 */
export function createTrailTracker(ask: (request: TrailRequest) => void) {
  let trail: Trail | null = null
  /** The satellite being asked about, or null. Only one request is made at a time. */
  let waitingFor: number | null = null
  /** Goes up whenever answers to earlier requests stop being right. */
  let round = 0

  function reset() {
    round += 1
    waitingFor = null
    trail = null
  }

  /** Takes an answer. Returns false if it is no longer of use. */
  function receive(answer: TrailAnswer): boolean {
    if (answer.round !== round) return false
    waitingFor = null
    trail = answer.trail
    return true
  }

  /** The trail to draw, or null until there is one. `speed` is how fast the clock runs. */
  function find(catalogueNumber: number, time: number, speed: number): Trail | null {
    if ((waitingFor ?? trail?.catalogueNumber ?? catalogueNumber) !== catalogueNumber) reset()
    if (trail?.catalogueNumber !== catalogueNumber) trail = null
    const reach = trail && (trail.periodMs * RENEW_AFTER || RETRY_AFTER_MS)
    // The next trail must be here before this one runs out.
    const soon = time + speed * NOTICE_MS
    const isDue = !trail || reach === null || Math.abs(soon - trail.middle) > reach
    if (isDue && waitingFor === null) {
      waitingFor = catalogueNumber
      const furthest = (trail?.periodMs ?? 0) * RENEW_AFTER * 0.9
      const ahead = Math.min(furthest, Math.max(-furthest, speed * AHEAD_MS))
      ask({ type: 'trail', round, catalogueNumber, time: time + ahead })
    }
    return trail
  }

  return { find, receive, reset }
}
