import { create } from 'zustand'
import { jumpTo, LIVE, readClock, runAt, stopAtLimit, type ClockState } from '../astro/clock.ts'

const TICK_MS = 1000

interface ClockStore {
  clock: ClockState
  /** The Observer's time, brought up to date every second and whenever the clock changes. */
  time: Date
  pause: () => void
  jump: (time: Date) => void
  /** 1 is normal speed, 60 is a minute each second, and less than 0 runs backwards. */
  run: (speed: number) => void
  returnToLive: () => void
}

/**
 * The one clock that everything reads its time from. Nothing else in the site may ask for the
 * present time to place something in the sky, or it would ignore a Scrubbed clock.
 */
export const useClockStore = create<ClockStore>()((set) => {
  const change = (next: (clock: ClockState, now: number) => ClockState) =>
    set(({ clock }) => {
      const now = Date.now()
      const changed = next(clock, now)
      return { clock: changed, time: new Date(readClock(changed, now)) }
    })

  return {
    clock: LIVE,
    time: new Date(readClock(LIVE, Date.now())),
    pause: () => change((clock, now) => runAt(clock, 0, now)),
    jump: (time) => change((clock, now) => jumpTo(clock, time.getTime(), now)),
    run: (speed) => change((clock, now) => runAt(clock, speed, now)),
    returnToLive: () => change(() => LIVE),
  }
})

/** The Observer's time at this instant, for anything drawn more often than once a second. */
export function currentTime(): Date {
  return new Date(readClock(useClockStore.getState().clock, Date.now()))
}

/** Keeps `time` up to date until the function it returns is called. */
export function startClock(): () => void {
  tick()
  const timer = setInterval(tick, TICK_MS)
  document.addEventListener('visibilitychange', catchUp)
  window.addEventListener('pageshow', catchUp)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', catchUp)
    window.removeEventListener('pageshow', catchUp)
  }
}

function tick() {
  useClockStore.setState(({ clock }) => ({
    clock: stopAtLimit(clock, Date.now()),
    time: currentTime(),
  }))
}

/** Browsers slow or stop timers in a background tab, so catch up as soon as it is seen again. */
function catchUp() {
  if (document.visibilityState === 'visible') tick()
}
