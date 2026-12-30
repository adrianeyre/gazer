import { create } from 'zustand'
import type { StreamName } from '../data/cameras/addresses.ts'
import type { CameraName } from '../data/cameras/cameras.ts'
import { useClockStore } from './clock-store.ts'
import { useSettingsStore } from './settings-store.ts'

/** Why a camera stopped by itself: the clock moved, or a dialog had to cover the video. */
export type StoppedBy = 'clock' | 'dialog'

interface CameraStore {
  /** The Onboard Camera in the window, or null while the window is closed. */
  open: CameraName | null
  /** Which of the ISS's streams is chosen. */
  stream: StreamName
  /** Whether someone has pressed play. Only then may YouTube be asked for anything (ADR-0010). */
  isPlaying: boolean
  stoppedBy: StoppedBy | null
  /** Opens a camera, in place of any other. */
  show: (camera: CameraName) => void
  close: () => void
  play: () => void
  choose: (stream: StreamName) => void
  /** Removes the player. Playing again has to be asked for. */
  stop: (by?: StoppedBy) => void
}

const CLOSED = { open: null, stream: 'inside', isPlaying: false, stoppedBy: null } as const

/** The window for Onboard Cameras. Nothing of it is remembered, so play is asked for every time. */
export const useCameraStore = create<CameraStore>()((set, get) => ({
  ...CLOSED,
  show: (camera) => {
    if (get().open !== camera) set({ ...CLOSED, open: camera })
  },
  close: () => set(CLOSED),
  play: () => set({ isPlaying: true, stoppedBy: null }),
  choose: (stream) => set({ stream }),
  stop: (by) => {
    const { open, isPlaying, stoppedBy } = get()
    // A moved clock stops a picture too. A dialog can cover one, so there is nothing to stop.
    if (open === null || (by !== 'clock' && !isPlaying)) return
    set({ isPlaying: false, stoppedBy: by ?? stoppedBy })
  },
}))

useClockStore.subscribe(({ clock }, { clock: before }) => {
  if (clock.mode === before.mode) return
  if (clock.mode === 'scrubbed') useCameraStore.getState().stop('clock')
  else if (useCameraStore.getState().stoppedBy) useCameraStore.setState({ stoppedBy: null })
})
useSettingsStore.subscribe(({ kidMode }) => {
  if (kidMode) useCameraStore.getState().stop()
})
window.addEventListener('offline', () => useCameraStore.getState().stop())
