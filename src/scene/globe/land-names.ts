import { MathUtils } from 'three'
import type { LandMap, LandShape } from '../../data/landmarks/land-map.ts'
import { isContinent, type LandmarkId } from '../../data/landmarks/landmarks.ts'

/** From this far above the ground, in the Earth's radius, continents are meant and not Countries. */
export const CONTINENTS_FROM = 1.6
/** From here, the Earth is too small to write on. */
const NOTHING_FROM = 7
/** From here down, every land has its name if there is room, however small it is. */
const ALL_BELOW = 0.5
/** How large a land must look just below `CONTINENTS_FROM`, in pixels. */
const LEAST_PIXELS = 26

export const areContinentsMeant = (altitude: number) => altitude >= CONTINENTS_FROM

/** How wide a land is on the screen if it were a square, in pixels. */
export const pixelsWide = ({ size }: LandShape, pixelsPerDegree: number) =>
  Math.sqrt(size) * pixelsPerDegree

/** The names to write from a height, the largest land first. What is picked out comes before all. */
export function findNamed(
  { shapes }: LandMap,
  altitude: number,
  pixelsPerDegree: number,
  picked: LandmarkId | null = null,
): LandShape[] {
  const chosen = picked === null ? undefined : shapes.get(picked)
  const others = [...shapes.values()].filter((shape) => {
    if (shape === chosen || altitude >= NOTHING_FROM) return false
    if (areContinentsMeant(altitude)) return isContinent(shape.id)
    // Antarctica has no Countries to be named instead.
    if (isContinent(shape.id)) return shape.id === 'antarctica'
    const least = LEAST_PIXELS * MathUtils.smoothstep(altitude, ALL_BELOW, CONTINENTS_FROM)
    return pixelsWide(shape, pixelsPerDegree) >= least
  })
  return [...(chosen ? [chosen] : []), ...others.toSorted((a, b) => b.size - a.size)]
}

/** The most names there can be at once, for the layer that holds them. */
export const MOST_NAMES = 90
