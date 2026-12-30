import { useEffect, useState } from 'react'
import { useClockStore } from '../store/clock-store.ts'

/** The present time, brought up to date every second even while the clock is Scrubbed. */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => useClockStore.subscribe(() => setNow(Date.now())), [])
  return now
}
