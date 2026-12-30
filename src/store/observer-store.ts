import { create } from 'zustand'
import { isOnEarth, type Place } from '../astro/place.ts'
import { withStorage } from './device-storage.ts'

const STORAGE_KEY = 'gazer:place'

export interface NamedPlace extends Place {
  name: string
  /** Its time zone, such as "Europe/London", if that is known for certain. */
  timeZone?: string
}

interface ObserverStore {
  /**
   * Where the Observer stands, or null until somewhere is chosen. This is the exact position, so it
   * must never be sent anywhere: use `toGridSquare` for that (ADR-0004).
   */
  place: NamedPlace | null
  choosePlace: (place: NamedPlace) => void
  forgetPlace: () => void
}

/** The Observer's place, which is remembered on this device. The clock holds the Observer's time. */
export const useObserverStore = create<ObserverStore>()((set) => ({
  place: recallPlace(),
  choosePlace: ({ name, latitude, longitude, heightKm, timeZone }) => {
    const place = { name, latitude, longitude, heightKm, ...(timeZone && { timeZone }) }
    withStorage((storage) => storage.setItem(STORAGE_KEY, JSON.stringify(place)))
    set({ place })
  },
  forgetPlace: () => {
    withStorage((storage) => storage.removeItem(STORAGE_KEY))
    set({ place: null })
  },
}))

/** Reads the remembered place. Anything unusable counts as nothing. */
export function recallPlace(): NamedPlace | null {
  const text = withStorage((storage) => storage.getItem(STORAGE_KEY))
  if (text === null) return null
  try {
    const value: unknown = JSON.parse(text)
    return isNamedPlace(value) ? value : null
  } catch {
    return null
  }
}

function isNamedPlace(value: unknown): value is NamedPlace {
  if (typeof value !== 'object' || value === null) return false
  const { name, latitude, longitude, heightKm, timeZone } = value as Partial<
    Record<string, unknown>
  >
  return (
    typeof name === 'string' &&
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    typeof heightKm === 'number' &&
    (timeZone === undefined || typeof timeZone === 'string') &&
    isOnEarth({ latitude, longitude })
  )
}
