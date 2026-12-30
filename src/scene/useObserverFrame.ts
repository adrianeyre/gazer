import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import type { SkyDirection } from '../astro/sky-position.ts'
import { bodyToSky } from '../astro/solar-system.ts'
import { currentTime, useClockStore } from '../store/clock-store.ts'
import { useSettingsStore } from '../store/settings-store.ts'
import { useObserverStore, type NamedPlace } from '../store/observer-store.ts'

/** Dusk in the west, for the time before a place is chosen. */
const SUN_WITHOUT_A_PLACE: SkyDirection = { azimuth: 270, elevation: -6 }

export interface ObserverFrame {
  /** Null until somewhere is chosen. */
  place: NamedPlace | null
  time: Date
  sun: SkyDirection
}

/** The Observer's place, time and Sun at this instant. */
export function observerNow(): ObserverFrame {
  const { place } = useObserverStore.getState()
  const time = currentTime()
  return { place, time, sun: place ? bodyToSky('Sun', place, time) : SUN_WITHOUT_A_PLACE }
}

/**
 * Calls `update` before each frame is drawn. The scene is drawn only on demand, so this also asks
 * for a frame when the clock ticks, or the place or the settings change, and for every frame while the clock runs
 * faster than normal.
 */
export function useObserverFrame(update: (frame: ObserverFrame) => void) {
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => {
    const redraw = () => invalidate()
    const stops = [useClockStore, useObserverStore, useSettingsStore].map((store) =>
      store.subscribe(redraw),
    )
    return () => stops.forEach((stop) => stop())
  }, [invalidate])

  useFrame(() => {
    update(observerNow())
    const { clock } = useClockStore.getState()
    if (clock.mode === 'scrubbed' && Math.abs(clock.speed) > 1) invalidate()
  })
}
