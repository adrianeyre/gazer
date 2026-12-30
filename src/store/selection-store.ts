import { create } from 'zustand'
import { keyOf, type SkyObject } from '../scene/sky-object.ts'
import { isShown, useLayerStore } from './layer-store.ts'
import { useSatelliteStore } from './satellite-store.ts'

interface SelectionStore {
  /** The Sky Object whose card is open. */
  selected: SkyObject | null
  select: (object: SkyObject) => void
  clear: () => void
}

/** The Sky Object someone has picked out. */
export const useSelectionStore = create<SelectionStore>()((set, get) => ({
  selected: null,
  select: (object) => {
    const { selected } = get()
    if (!selected || keyOf(selected) !== keyOf(object)) set({ selected: object })
  },
  clear: () => set({ selected: null }),
}))

// A card for something that is no longer in the sky would only confuse.
useLayerStore.subscribe((layers) => {
  const { selected, clear } = useSelectionStore.getState()
  if (selected && !isShown(selected, layers)) clear()
})
useSatelliteStore.subscribe(({ satellites }, { satellites: before }) => {
  if (satellites === before) return
  const { selected, clear } = useSelectionStore.getState()
  if (selected?.kind !== 'satellite') return
  // It went with the full catalogue.
  if (before.has(selected.catalogueNumber) && !satellites.has(selected.catalogueNumber)) clear()
})
