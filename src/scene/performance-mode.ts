import { MathUtils } from 'three'
import type { SatelliteInfo } from '../data/satellites/satellite.ts'
import { useSettingsStore } from '../store/settings-store.ts'
import { MOST_CITIES } from './globe/globe-cities.ts'

/** The most satellites too faint to see that performance mode draws. */
export const MOST_FAINT_SATELLITES = 100
/** The faintest stars that it draws. */
const FAINTEST_STAR = 4.5

/** Each City on the globe has at least this much of the screen, on average. */
const PIXELS_FOR_EACH_CITY = 6000
const MOST_CITIES_IN_PERFORMANCE_MODE = 30
/** The most names of Countries and other lands, and as many again of Cities. */
const MOST_NAMES = 20

export const isPerformanceMode = () => useSettingsStore.getState().performanceMode

/**
 * Says which satellites to draw in one frame. In performance mode that is every one that can be
 * bright, whichever is picked out, and only some of the thousands of others.
 */
export function limitSatellites(
  selectedNumber: number | null,
): (satellite: Pick<SatelliteInfo, 'catalogueNumber' | 'isBright'>) => boolean {
  if (!isPerformanceMode()) return () => true
  let faint = 0
  return ({ catalogueNumber, isBright }) => {
    if (isBright || catalogueNumber === selectedNumber) return true
    faint += 1
    return faint <= MOST_FAINT_SATELLITES
  }
}

/** The most Cities to mark on the globe, which is fewer on a small screen. */
export function limitCities({ width, height }: { width: number; height: number }): number {
  if (isPerformanceMode()) return MOST_CITIES_IN_PERFORMANCE_MODE
  return Math.round(MathUtils.clamp((width * height) / PIXELS_FOR_EACH_CITY, 40, MOST_CITIES))
}

export const limitNames = (most: number) =>
  isPerformanceMode() ? Math.min(MOST_NAMES, most) : most

export const limitStars = (faintest: number) =>
  isPerformanceMode() ? Math.min(FAINTEST_STAR, faintest) : faintest
