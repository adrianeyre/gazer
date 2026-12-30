import { MathUtils } from 'three'
import { CONSTELLATIONS, type Constellation } from '../data/catalogs/constellations.ts'
import { starAt, type Star } from '../data/catalogs/stars.ts'
import { STARS_DISTANCE, starVector } from './scene-space.ts'

/** A line between two stars. */
interface Piece {
  constellation: Constellation
  from: Star
  to: Star
}

export const PIECES: readonly Piece[] = CONSTELLATIONS.flatMap((constellation) =>
  constellation.lines.flatMap((line) =>
    line.slice(1).map((star, index) => ({
      constellation,
      from: starAt(line[index] ?? NaN),
      to: starAt(star),
    })),
  ),
)

/** The two ends of each piece, turned like the stars by `starsToScene`. */
export const PIECE_POSITIONS = new Float32Array(
  PIECES.flatMap(({ from, to }) =>
    [from, to].flatMap((star) => starVector(star).multiplyScalar(STARS_DISTANCE).toArray()),
  ),
)

/** How far each end is from the piece's first star, then from its second, in degrees. */
export const PIECE_DISTANCES = new Float32Array(
  PIECES.flatMap(({ from, to }) => {
    const length = MathUtils.radToDeg(starVector(from).angleTo(starVector(to)))
    return [0, length, length, 0]
  }),
)

/** Which constellation each piece belongs to, by its place in `CONSTELLATIONS`, for both of its ends. */
export const PIECE_OWNERS = new Float32Array(
  PIECES.flatMap(({ constellation }) => {
    const owner = CONSTELLATIONS.indexOf(constellation)
    return [owner, owner]
  }),
)

/** The magnitude of the fainter of each piece's two stars, for both of its ends. */
export const PIECE_MAGNITUDES = new Float32Array(
  PIECES.flatMap(({ from, to }) => {
    const fainter = Math.max(from.magnitude, to.magnitude)
    return [fainter, fainter]
  }),
)

/** The magnitude at which half of a constellation's stars show, which is when it counts as Visible. */
export function constellationMagnitude({ lines }: Constellation): number {
  const magnitudes = [...new Set(lines.flat())]
    .map((star) => starAt(star).magnitude)
    .toSorted((a, b) => a - b)
  return magnitudes[Math.floor((magnitudes.length - 1) / 2)] ?? Infinity
}
