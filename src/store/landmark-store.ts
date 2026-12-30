import { create } from 'zustand'
import type { LandMap } from '../data/landmarks/land-map.ts'
import { loadLandMap } from '../data/landmarks/load-land-map.ts'
import type { LandmarkId } from '../data/landmarks/landmarks.ts'
import { useSelectionStore } from './selection-store.ts'
import { useViewStore } from './view-store.ts'

interface LandmarkStore {
  /** The Landmark whose card is open. */
  picked: LandmarkId | null
  /** The one under the mouse. */
  pointed: LandmarkId | null
  /** The one that the quiz lights up. It opens no card, and says nothing about what it is. */
  lit: LandmarkId | null
  /** The shapes and borders, once they are here. */
  map: LandMap | null
  hasFailed: boolean
  pick: (id: LandmarkId) => void
  point: (id: LandmarkId | null) => void
  light: (id: LandmarkId | null) => void
  clear: () => void
  /** Gets the shapes, if they are not here yet. */
  load: () => Promise<void>
}

/** The Landmark that is picked out on the globe. A Landmark is not a Sky Object. */
export const useLandmarkStore = create<LandmarkStore>()((set, get) => ({
  picked: null,
  pointed: null,
  lit: null,
  map: null,
  hasFailed: false,
  pick: (id) => {
    if (get().picked === id) return
    set({ picked: id })
    // Only one card can be open.
    useSelectionStore.getState().clear()
  },
  point: (id) => {
    if (get().pointed !== id) set({ pointed: id })
  },
  light: (id) => {
    if (get().lit !== id) set({ lit: id })
  },
  clear: () => {
    if (get().picked !== null) set({ picked: null })
  },
  load: async () => {
    if (get().map) return
    set({ hasFailed: false })
    try {
      set({ map: await loadLandMap() })
    } catch {
      set({ hasFailed: true })
    }
  },
}))

/** The Landmark that is outlined and that the globe turns to. */
export const shownLandmark = ({ lit, picked }: Pick<LandmarkStore, 'lit' | 'picked'>) =>
  lit ?? picked

useSelectionStore.subscribe(({ selected }) => {
  if (selected) useLandmarkStore.getState().clear()
})
// Only the globe shows them.
useViewStore.subscribe(({ view }, before) => {
  if (view === before.view || view === 'globe') return
  useLandmarkStore.getState().clear()
  useLandmarkStore.getState().point(null)
})
