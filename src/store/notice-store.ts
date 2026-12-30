import { create } from 'zustand'

interface NoticeStore {
  /** The kinds of message about satellites that someone has closed since all was last well. */
  closed: readonly string[]
  close: (kind: string) => void
  /** All is well, so whatever goes wrong next is news. */
  startAgain: () => void
}

/** Remembers which messages were closed, so that they do not come back with every update or view. */
export const useNoticeStore = create<NoticeStore>()((set) => ({
  closed: [],
  close: (kind) => set(({ closed }) => ({ closed: [...closed, kind] })),
  startAgain: () => set({ closed: [] }),
}))
