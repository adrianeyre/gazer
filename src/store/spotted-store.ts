import { create } from 'zustand'
import type { BadgeId } from '../data/spotted/badges.ts'
import {
  addSpotting,
  readLog,
  removeEntry,
  type LogEntry,
  type Spotted,
  type SpottedLog,
} from '../data/spotted/spotted-log.ts'
import { withStorage } from './device-storage.ts'

const STORAGE_KEY = 'gazer:spotted'

interface SpottedStore extends SpottedLog {
  /** Gives back what is now in the log and any Badges earned, or null if it could not be saved. */
  spot: (what: Spotted) => { entry: LogEntry; earned: readonly BadgeId[] } | null
  /** Gives back whether it was deleted. */
  remove: (key: string) => boolean
}

/** The Spotted Log and the Badges. They stay on this device, and never say where it has been. */
export const useSpottedStore = create<SpottedStore>()((set) => {
  /** Saves first, so that nothing shows in the log that will be gone the next time. */
  function save({ entries, badges }: SpottedLog): boolean {
    const isSaved = withStorage((storage) => {
      storage.setItem(STORAGE_KEY, JSON.stringify({ entries, badges }))
      return true
    })
    if (isSaved) set({ entries, badges })
    return isSaved === true
  }

  return {
    ...recallLog(),
    spot: (what) => {
      // Another tab may have added to it since.
      const { log, entry, earned } = addSpotting(recallLog(), what, Date.now())
      return save(log) ? { entry, earned } : null
    },
    remove: (key) => save(removeEntry(recallLog(), key)),
  }
})

export function recallLog(): SpottedLog {
  return readLog(withStorage((storage) => storage.getItem(STORAGE_KEY)))
}
