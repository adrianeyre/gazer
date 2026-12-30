import { create } from 'zustand'

interface UpdateStore {
  /** Reloads with the version that is waiting, or null if this is the latest. */
  update: (() => void) | null
  offer: (update: () => void) => void
  dismiss: () => void
}

/** Whether a new version of the site is ready. `pwa.ts` says when. */
export const useUpdateStore = create<UpdateStore>()((set) => ({
  update: null,
  offer: (update) => set({ update }),
  dismiss: () => set({ update: null }),
}))
