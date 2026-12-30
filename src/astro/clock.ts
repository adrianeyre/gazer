/** The clock runs from the start of 1900 to the end of 2100, in UTC (PRD 6.4). */
export const EARLIEST_TIME = Date.UTC(1900, 0, 1)
export const LATEST_TIME = Date.UTC(2101, 0, 1) - 1

/**
 * What the clock is doing. Times are in milliseconds since 1970, and `now` is always the device's
 * own time. Scrubbed time is worked out from when it was last set, so it needs no ticking.
 */
export type ClockState =
  | { mode: 'live' }
  | {
      mode: 'scrubbed'
      /** The time shown at the moment `setAt`. */
      time: number
      setAt: number
      /** 1 is normal speed, 0 is paused and less than 0 runs backwards. */
      speed: number
    }

export const LIVE: ClockState = { mode: 'live' }

export function readClock(state: ClockState, now: number): number {
  return withinLimits(state.mode === 'live' ? now : state.time + (now - state.setAt) * state.speed)
}

/** Runs from the time now shown, at a new speed. A speed of 0 pauses. */
export function runAt(state: ClockState, speed: number, now: number): ClockState {
  if (!Number.isFinite(speed)) throw new RangeError('The speed is not a number')
  // Live time already runs at normal speed.
  if (state.mode === 'live' && speed === 1) return state
  return stopAtLimit({ mode: 'scrubbed', time: readClock(state, now), setAt: now, speed }, now)
}

/** Moves to a time, or to the nearest limit. A paused clock stays paused, and others keep running. */
export function jumpTo(state: ClockState, time: number, now: number): ClockState {
  if (Number.isNaN(time)) throw new RangeError('The time is not valid')
  const speed = state.mode === 'live' ? 1 : state.speed
  return stopAtLimit({ mode: 'scrubbed', time: withinLimits(time), setAt: now, speed }, now)
}

/** Pauses a Scrubbed clock that has reached the limit it was running towards. */
export function stopAtLimit(state: ClockState, now: number): ClockState {
  if (state.mode === 'live' || state.speed === 0) return state
  const time = readClock(state, now)
  if (time !== (state.speed > 0 ? LATEST_TIME : EARLIEST_TIME)) return state
  return { mode: 'scrubbed', time, setAt: now, speed: 0 }
}

function withinLimits(time: number): number {
  return Math.min(LATEST_TIME, Math.max(EARLIEST_TIME, time))
}
