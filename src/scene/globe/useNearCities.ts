import { useEffect } from 'react'
import { useCityStore } from '../../store/city-store.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { isRoundOn, useQuizStore } from '../../store/quiz-store.ts'
import { CITIES_BELOW } from './globe-cities.ts'

/**
 * Downloads the list of Cities once the globe is near enough to show them, because it is large. Says
 * whether that failed. Zooming out and in tries again.
 */
export function useNearCities(): boolean {
  const areNear = useGlobeStore((state) => state.look.altitude <= CITIES_BELOW)
  const areOn = useLayerStore((state) => state.cities)
  const hasFailed = useCityStore((state) => state.hasFailed)
  const load = useCityStore((state) => state.load)
  // The quiz hides them.
  const isInRound = useQuizStore(isRoundOn)
  const areNeeded = areNear && areOn && !isInRound
  useEffect(() => {
    if (areNeeded) load()
  }, [areNeeded, load])
  return areNeeded && hasFailed
}
