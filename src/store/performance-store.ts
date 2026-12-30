import { create } from 'zustand'
import { withStorage } from './device-storage.ts'
import { useSettingsStore } from './settings-store.ts'

const STORAGE_KEY = 'gazer:performance-suggested'

interface PerformanceStore {
  /** Whether performance mode is being suggested now. */
  isSuggested: boolean
  /** Whether it has been suggested before, on this device. It is only ever suggested once. */
  wasSuggested: boolean
  suggest: () => void
  accept: () => void
  dismiss: () => void
}

/** Offers performance mode, once, to someone whose device is struggling. */
export const usePerformanceStore = create<PerformanceStore>()((set, get) => ({
  isSuggested: false,
  wasSuggested: withStorage((storage) => storage.getItem(STORAGE_KEY)) === 'yes',
  suggest: () => {
    if (get().wasSuggested || useSettingsStore.getState().performanceMode) return
    withStorage((storage) => storage.setItem(STORAGE_KEY, 'yes'))
    set({ isSuggested: true, wasSuggested: true })
  },
  accept: () => {
    useSettingsStore.getState().change({ performanceMode: true })
    set({ isSuggested: false })
  },
  dismiss: () => set({ isSuggested: false }),
}))

// Whoever finds it in the settings first needs no suggestion.
useSettingsStore.subscribe(({ performanceMode }) => {
  if (performanceMode) usePerformanceStore.getState().dismiss()
})
