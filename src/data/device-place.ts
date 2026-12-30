import type { Place } from '../astro/place.ts'

export type PlaceProblem = 'refused' | 'unavailable' | 'slow'

/** How long to wait before offering another way to choose a place. */
export const SLOW_AFTER_MS = 10_000

const GIVE_UP_AFTER_MS = 60_000
const OLDEST_POSITION_MS = 10 * 60_000

const PERMISSION_DENIED = 1
const TIMEOUT = 3

interface Listener {
  onPlace: (place: Place) => void
  /** After `slow` the device keeps trying, so a place may still arrive. */
  onProblem: (problem: PlaceProblem) => void
}

/**
 * Asks the device where it is, which makes the browser ask for permission. Call it only after saying
 * why. The function it returns stops anything more from being reported.
 */
export function findDevicePlace({ onPlace, onProblem }: Listener): () => void {
  // Older types say this is always here, but some browsers and settings leave it out.
  const geolocation: Geolocation | undefined = navigator.geolocation
  if (!geolocation) {
    onProblem('unavailable')
    return () => {}
  }

  let isWaiting = true
  // The browser's own timeout does not start until permission is given, so it is not enough alone.
  const slowTimer = setTimeout(() => onProblem('slow'), SLOW_AFTER_MS)
  const stop = () => {
    isWaiting = false
    clearTimeout(slowTimer)
  }

  geolocation.getCurrentPosition(
    ({ coords: { latitude, longitude, altitude } }) => {
      if (!isWaiting) return
      stop()
      onPlace({ latitude, longitude, heightKm: (altitude ?? 0) / 1000 })
    },
    ({ code }) => {
      if (!isWaiting) return
      stop()
      if (code === PERMISSION_DENIED) onProblem('refused')
      else onProblem(code === TIMEOUT ? 'slow' : 'unavailable')
    },
    { timeout: GIVE_UP_AFTER_MS, maximumAge: OLDEST_POSITION_MS },
  )
  return stop
}
