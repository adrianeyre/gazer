import { create } from 'zustand'

interface ShareStore {
  /** What to say about a link that was opened, or null if all is well. */
  message: string | null
  say: (message: string | null) => void
}

export const useShareStore = create<ShareStore>()((set) => ({
  message: null,
  say: (message) => set({ message }),
}))
