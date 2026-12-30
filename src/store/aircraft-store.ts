import { create } from 'zustand'
import { createAircraftPoller } from '../data/aircraft/aircraft-poller.ts'
import {
  createAircraftSource,
  type AircraftResult,
  type AircraftSourceState,
} from '../data/aircraft/aircraft-source.ts'
import { updateTracks, type AircraftTracks } from '../data/aircraft/aircraft-track.ts'
import { FORGET_AFTER_MS } from '../data/aircraft/aircraft-settings.ts'
import { HAS_PLANES } from '../data/features.ts'
import type { AircraftRange } from '../data/aircraft/aircraft.ts'
import { avioAdsb } from '../data/aircraft/avioadsb.ts'
import { toGridSquare, type GridSquare } from '../data/aircraft/grid-square.ts'
import { createBrowserStore } from '../data/store.ts'
import { useClockStore } from './clock-store.ts'
import { useObserverStore } from './observer-store.ts'
import { useViewStore } from './view-store.ts'

export interface AircraftStore extends AircraftSourceState {
  /** Every aircraft in the air that the source sent for the Observer's Grid Square. */
  tracks: AircraftTracks
  /** When the last answer for this square came, or null if none has. */
  answeredAt: number | null
  /** The range that answer covers, or null if there is none. */
  answeredRange: AircraftRange | null
  /** Why the latest request got no aircraft, or null if it did. */
  problem: { retryAt: number; isQuotaUsedUp: boolean } | null
}

/** Whether the aircraft in a range are known, so that where there are none, the sky is empty. */
export function hasCoverage(
  { answeredAt, answeredRange, problem }: AircraftStore,
  range: AircraftRange,
  now: number,
): boolean {
  if (answeredAt === null || problem?.isQuotaUsedUp) return false
  // The Globe View's range covers the Sky View's, but not the other way round.
  return (answeredRange === 'globe' || range === 'sky') && now - answeredAt <= FORGET_AFTER_MS
}

const NOTHING_YET = { tracks: new Map(), answeredAt: null, answeredRange: null, problem: null }

/** Live aircraft around the Observer. */
export const useAircraftStore = create<AircraftStore>()(() => ({
  ...NOTHING_YET,
  lastFetchedAt: null,
  quotaRemaining: null,
}))

// One for the whole page, so that starting twice, as React does in development, shares a request.
const avioAdsbSource = createAircraftSource(avioAdsb, createBrowserStore())

/**
 * Keeps the aircraft up to date until the function it returns is called. It asks only while the page
 * can be seen, the clock is Live (ADR-0005) and the open view has aircraft. It asks for the range of
 * that view, and sends only the Grid Square (ADR-0004).
 */
export function startAircraft({ getAircraft } = avioAdsbSource): () => void {
  if (!HAS_PLANES) return () => {}
  const poller = createAircraftPoller({ getAircraft, onResult: receive })
  let square: GridSquare | null = null

  function update() {
    const { place } = useObserverStore.getState()
    const newSquare = place && toGridSquare(place)
    const isNewSquare = newSquare !== square
    // Before anyone is told, because a shared link then turns the view, which calls this again.
    square = newSquare
    if (isNewSquare) useAircraftStore.setState(NOTHING_YET)
    const isLive = useClockStore.getState().clock.mode === 'live'
    const { view } = useViewStore.getState()
    // The Solar System View has no aircraft, so asking would only use up the day's requests.
    const isShown = document.visibilityState === 'visible' && (view === 'sky' || view === 'globe')
    poller.watch(square, isLive && isShown, view === 'globe' ? 'globe' : 'sky')
  }

  update()
  const stops = [
    useObserverStore.subscribe(update),
    useViewStore.subscribe(update),
    useClockStore.subscribe(({ clock }, before) => {
      if (clock.mode !== before.clock.mode) update()
    }),
  ]
  document.addEventListener('visibilitychange', update)
  window.addEventListener('pageshow', update)
  return () => {
    stops.forEach((stop) => stop())
    document.removeEventListener('visibilitychange', update)
    window.removeEventListener('pageshow', update)
    poller.watch(null, false)
    useAircraftStore.setState(NOTHING_YET)
  }
}

function receive(result: AircraftResult, range: AircraftRange) {
  const { lastFetchedAt, quotaRemaining } = result
  useAircraftStore.setState(({ tracks, problem }) => {
    if (result.status === 'ok') {
      return {
        lastFetchedAt,
        quotaRemaining,
        tracks: updateTracks(tracks, result.aircraft, result.fetchedAt),
        answeredAt: result.fetchedAt,
        answeredRange: range,
        problem: null,
      }
    }
    const { retryAt, isQuotaUsedUp, lastError } = result
    return {
      lastFetchedAt,
      quotaRemaining,
      tracks: isQuotaUsedUp ? new Map() : tracks,
      // Being asked again a moment after it answered is not a problem.
      problem: lastError === null && !isQuotaUsedUp ? problem : { retryAt, isQuotaUsedUp },
    }
  })
}
