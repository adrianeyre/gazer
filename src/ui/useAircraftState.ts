import { findGlobeAircraft } from '../scene/globe/globe-objects.ts'
import { findAircraft } from '../scene/sky-aircraft.ts'
import { hasCoverage, useAircraftStore } from '../store/aircraft-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useLayerStore } from '../store/layer-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { findAircraftState } from './aircraft-status.ts'
import { useIsOnline } from './useIsOnline.ts'
import { useNow } from './useNow.ts'

/** What to say about the aircraft that are Overhead, or on the globe. Null if there is no place. */
export function useAircraftState(isGlobe: boolean) {
  const place = useObserverStore((state) => state.place)
  const isLive = useClockStore(({ clock }) => clock.mode === 'live')
  const isOn = useLayerStore((state) => state.aircraft)
  const now = useNow()
  const isOnline = useIsOnline()
  const aircraft = useAircraftStore()
  if (!place) return null

  const find = isGlobe ? findGlobeAircraft : findAircraft
  const shown = isLive ? find(aircraft.tracks, place, now).length : 0
  // An answer for the Sky View says nothing about the rest of the Globe View's range.
  const answeredAt = hasCoverage(aircraft, isGlobe ? 'globe' : 'sky', now)
    ? aircraft.answeredAt
    : null
  const { problem } = aircraft
  return {
    state: findAircraftState({ answeredAt, problem }, { isLive, isOn, isOnline, shown, now }),
    shown,
    situation: { isGlobe, retryAt: problem?.retryAt ?? now, now },
  }
}
