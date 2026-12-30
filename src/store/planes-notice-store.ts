import { create } from 'zustand'
import { withStorage } from './device-storage.ts'

const STORAGE_KEY = 'gazer:planes-notice'

interface PlanesNoticeStore {
  /** Whether someone has read, on this device, where planes come from. They are told only once. */
  isRead: boolean
  dismiss: () => void
}

export const usePlanesNoticeStore = create<PlanesNoticeStore>()((set) => ({
  isRead: withStorage((storage) => storage.getItem(STORAGE_KEY)) === 'read',
  dismiss: () => {
    withStorage((storage) => storage.setItem(STORAGE_KEY, 'read'))
    set({ isRead: true })
  },
}))
