import { create } from 'zustand'
import type { ContinentId, LandmarkId } from '../data/landmarks/landmarks.ts'
import { useLandmarkStore } from './landmark-store.ts'
import { useSelectionStore } from './selection-store.ts'
import { useViewStore } from './view-store.ts'

/** How many of a land's Cities show at first, and how many more each time someone asks. */
export const CITIES_AT_ONCE = 50

interface LandmarkListStore {
  isOpen: boolean
  query: string
  /** The one continent and the one land whose lists are open, so that the page stays short. */
  continent: ContinentId | null
  land: string | null
  /** How many of that land's Cities show. */
  most: number
  /** What was chosen from the list. Closing its card opens the list again, there. */
  chosen: LandmarkId | null
  open: () => void
  close: () => void
  search: (query: string) => void
  toggleContinent: (continent: ContinentId) => void
  toggleLand: (land: string) => void
  showMore: () => void
  /** Closes the list to open a card. */
  leaveFor: (landmark: LandmarkId) => void
  /** Whoever has gone on to something else does not want the list back. */
  forget: () => void
}

const AT_FIRST = { query: '', continent: null, land: null, most: CITIES_AT_ONCE, chosen: null }

/** The list of Landmarks, which is as it was left when someone comes back from a card. */
export const useLandmarkListStore = create<LandmarkListStore>()((set, get) => ({
  isOpen: false,
  ...AT_FIRST,
  open: () => set({ ...AT_FIRST, isOpen: true }),
  close: () => set({ isOpen: false }),
  search: (query) => set({ query }),
  toggleContinent: (continent) =>
    set({ continent: get().continent === continent ? null : continent, land: null }),
  toggleLand: (land) => set({ land: get().land === land ? null : land, most: CITIES_AT_ONCE }),
  showMore: () => set({ most: get().most + CITIES_AT_ONCE }),
  leaveFor: (landmark) => set({ isOpen: false, chosen: landmark }),
  forget: () => {
    if (!get().isOpen && get().chosen !== null) set({ chosen: null })
  },
}))

useLandmarkStore.subscribe(({ picked }, before) => {
  if (picked !== null || before.picked === null) return
  if (useLandmarkListStore.getState().chosen === null) return
  const isStillThere =
    useViewStore.getState().view === 'globe' && useSelectionStore.getState().selected === null
  if (isStillThere) useLandmarkListStore.setState({ isOpen: true })
  else useLandmarkListStore.getState().forget()
})
useSelectionStore.subscribe(({ selected }) => {
  if (selected) useLandmarkListStore.getState().forget()
})
useViewStore.subscribe(({ view }) => {
  if (view !== 'globe') useLandmarkListStore.getState().forget()
})
