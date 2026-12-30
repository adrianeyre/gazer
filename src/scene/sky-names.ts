import type { Vector3 } from 'three'
import { CONSTELLATIONS } from '../data/catalogs/constellations.ts'
import { NAMED_STARS } from '../data/catalogs/stars.ts'
import { overlap, type Box } from './boxes.ts'
import { constellationMagnitude } from './constellation-lines.ts'
import { starVector } from './scene-space.ts'
import type { SkyObject } from './sky-object.ts'

/** The name of a star or constellation, to write on the sky. */
export interface SkyName {
  kind: 'star' | 'constellation'
  text: string
  object: SkyObject
  /** Where it is among the stars, as `starVector` gives it. */
  direction: Vector3
  /** The faintest magnitude that must be Visible for this to be. */
  magnitude: number
}

/** The most important first. A name gives way to any before it. */
export const SKY_NAMES: readonly SkyName[] = [
  ...CONSTELLATIONS.flatMap((constellation) =>
    constellation.labels.map(({ text, ...position }) => ({
      kind: 'constellation' as const,
      text,
      object: { kind: 'constellation' as const, id: constellation.id },
      direction: starVector(position),
      magnitude: constellationMagnitude(constellation),
    })),
  ),
  ...NAMED_STARS.map(({ name, index, magnitude, ...position }) => ({
    kind: 'star' as const,
    text: name,
    object: { kind: 'star' as const, star: index },
    direction: starVector(position),
    magnitude,
  })),
]

/**
 * Picks where to write each name, trying each of its places in turn, so that no name covers another
 * or anything already taken. Null means that there is no room for it.
 */
export function fitNames(
  names: readonly (readonly Box[])[],
  taken: readonly Box[],
): (Box | null)[] {
  const filled = [...taken]
  return names.map((places) => {
    const free = places.find((box) => !filled.some((other) => overlap(box, other)))
    if (free) filled.push(free)
    return free ?? null
  })
}
