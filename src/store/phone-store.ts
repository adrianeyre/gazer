import type { Quaternion } from 'three'
import { create } from 'zustand'
import { shortestTurn } from '../astro/angles.ts'
import { followPhone, type PhoneProblem } from '../data/phone-sensor.ts'
import { createPhoneTracker } from '../scene/phone-direction.ts'
import { withStorage } from './device-storage.ts'
import { useLookStore } from './look-store.ts'

const STORAGE_KEY = 'gazer:compass-correction'

export interface PhoneStore {
  /** Whether the view follows the phone. */
  status: 'off' | 'starting' | 'on'
  /** Why it could not, the last time it was tried. */
  problem: PhoneProblem | null
  /** How the phone is held, measured from magnetic north. Null until it is known. */
  attitude: Quaternion | null
  isCompassPoor: boolean
  /** Whether turning the view corrects the compass, rather than taking over from the phone. */
  isCorrecting: boolean
  /** Degrees clockwise to add to the compass, set by hand and remembered on this device. */
  correction: number
  /** Call this straight from a tap, or an iPhone will not ask for permission. */
  start: () => void
  stop: () => void
  dismissProblem: () => void
  setCorrecting: (isCorrecting: boolean) => void
  correctBy: (degrees: number) => void
  resetCorrection: () => void
}

let stopFollowing = () => {}

/** Steering the view by pointing the phone. */
export const usePhoneStore = create<PhoneStore>()((set, get) => {
  function correct(correction: number) {
    withStorage((storage) => storage.setItem(STORAGE_KEY, String(correction)))
    set({ correction })
  }

  return {
    status: 'off',
    problem: null,
    attitude: null,
    isCompassPoor: false,
    isCorrecting: false,
    correction: recallCorrection(),
    start: () => {
      if (get().status !== 'off') return
      set({ status: 'starting', problem: null })
      const track = createPhoneTracker()
      stopFollowing = followPhone({
        onReading: (reading) => set({ status: 'on', ...track(reading) }),
        onProblem: (problem) => set({ status: 'off', problem }),
      })
    },
    stop: () => {
      stopFollowing()
      set({ status: 'off', attitude: null, isCompassPoor: false, isCorrecting: false })
      useLookStore.getState().level()
    },
    dismissProblem: () => set({ problem: null }),
    setCorrecting: (isCorrecting) => set({ isCorrecting }),
    correctBy: (degrees) => correct(shortestTurn(get().correction + degrees)),
    resetCorrection: () => correct(0),
  }
})

/** Reads the remembered correction. Anything unusable counts as none. */
export function recallCorrection(): number {
  const degrees = Number(withStorage((storage) => storage.getItem(STORAGE_KEY)))
  return Number.isFinite(degrees) ? shortestTurn(degrees) : 0
}
