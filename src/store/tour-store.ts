import { create } from 'zustand'
import { withStorage } from './device-storage.ts'
import { useObserverStore } from './observer-store.ts'

const STORAGE_KEY = 'gazer:tour'

interface TourStore {
  isOpen: boolean
  start: () => void
  /** Finishes or skips it. It then opens again only when asked for. */
  end: () => void
}

/** The tour for a first visit. Someone who has chosen a place already has been here before. */
export const useTourStore = create<TourStore>()((set) => ({
  isOpen: isFirstVisit(),
  start: () => set({ isOpen: true }),
  end: () => {
    withStorage((storage) => storage.setItem(STORAGE_KEY, 'done'))
    set({ isOpen: false })
  },
}))

export function isFirstVisit(): boolean {
  const isDone = withStorage((storage) => storage.getItem(STORAGE_KEY)) === 'done'
  return !isDone && useObserverStore.getState().place === null
}
