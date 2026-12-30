import { timeZoneOf } from '../data/time-zone.ts'
import { useObserverStore } from '../store/observer-store.ts'

/** The time zone of the Observer's place, or nothing without a place. */
export const useTimeZone = (): string | undefined =>
  useObserverStore(({ place }) => (place ? timeZoneOf(place) : undefined))
