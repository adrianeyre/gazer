import type { Position } from '../../astro/place.ts'
import { continentOf, isContinent, type LandmarkId } from './landmarks.ts'
import type { Line, Shapes } from './shape-format.ts'

export interface Bounds {
  west: number
  east: number
  south: number
  north: number
}

/** A closed line. A point is in a land if it is inside an odd number of its rings, so holes work too. */
export interface Ring {
  line: Line
  bounds: Bounds
}

/** The shape of a continent or a land, in degrees. */
export interface LandShape {
  id: LandmarkId
  rings: readonly Ring[]
  /** Its edge, without the cuts that maps make at the 180 degree line and the South Pole. */
  outline: readonly Line[]
  label: Position
  /** How much of the Earth it covers, for which is larger. */
  size: number
}

export interface Border {
  line: Line
  isDisputed: boolean
}

export interface LandMap {
  shapes: ReadonlyMap<LandmarkId, LandShape>
  borders: readonly Border[]
}

export function makeLandMap({ lines, borders, disputed, pieces, labels }: Shapes): LandMap {
  const isDisputed = new Set(disputed)
  /** The lines of each Landmark. One that it has on both sides is inside it, and not on its edge. */
  const edges = new Map<LandmarkId, Set<number>>()
  const rings = new Map<LandmarkId, Ring[]>()
  for (const piece of pieces) {
    const made = piece.rings.map((ring) => makeRing(ring, lines))
    for (const id of new Set([piece.land, piece.continent])) {
      rings.set(id, [...(rings.get(id) ?? []), ...made])
      const edge = edges.get(id) ?? new Set()
      edges.set(id, edge)
      for (const part of piece.rings.flat()) {
        const line = part < 0 ? ~part : part
        if (!edge.delete(line)) edge.add(line)
      }
    }
  }
  const shapes = [...rings].map(([id, all]): LandShape => {
    const [longitude, latitude] = labels[id] ?? [NaN, NaN]
    return {
      id,
      rings: all,
      outline: [...(edges.get(id) ?? [])].flatMap((line) => withoutCuts(lines[line] ?? [])),
      label: { longitude, latitude },
      size: all.reduce((sum, { line }) => sum + sizeOf(line), 0),
    }
  })
  return {
    shapes: new Map(shapes.map((shape) => [shape.id, shape])),
    borders: borders.map((line) => ({ line: lines[line] ?? [], isDisputed: isDisputed.has(line) })),
  }
}

/** The Country, Territory or Antarctica at a place, or null at sea. */
export function landAt({ shapes }: LandMap, position: Position): LandmarkId | null {
  let found: LandShape | null = null
  for (const shape of shapes.values()) {
    if (isContinent(shape.id) && shape.id !== 'antarctica') continue
    // Where a small land is inside a large one, the small one is meant.
    if ((found === null || shape.size < found.size) && isIn(shape, position)) found = shape
  }
  return found?.id ?? null
}

/** The continent at a place, or null at sea. A Country can have land in two. */
export function continentAt({ shapes }: LandMap, position: Position): LandmarkId | null {
  for (const shape of shapes.values()) {
    if (isContinent(shape.id) && isIn(shape, position)) return shape.id
  }
  return null
}

/** What to pick out for a land when only continents are shown. */
export const toContinent = (id: LandmarkId): LandmarkId => continentOf(id) ?? id

export function isIn({ rings }: Pick<LandShape, 'rings'>, { longitude, latitude }: Position) {
  let isInside = false
  for (const { line, bounds } of rings) {
    if (latitude < bounds.south || latitude > bounds.north) continue
    if (longitude < bounds.west || longitude > bounds.east) continue
    for (let index = 2; index < line.length; index += 2) {
      const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = [
        line[index - 2],
        line[index - 1],
        line[index],
        line[index + 1],
      ]
      // Whether a line due east from the place goes through this side.
      if (y1 > latitude !== y2 > latitude) {
        if (longitude < x1 + ((latitude - y1) / (y2 - y1)) * (x2 - x1)) isInside = !isInside
      }
    }
  }
  return isInside
}

function makeRing(ring: readonly number[], lines: readonly Line[]): Ring {
  const line: number[] = []
  for (const part of ring) {
    const points = part < 0 ? backwards(lines[~part] ?? []) : (lines[part] ?? [])
    // Each starts where the one before ended.
    for (let index = line.length === 0 ? 0 : 2; index < points.length; index += 1) {
      line.push(points[index] ?? 0)
    }
  }
  const bounds = { west: Infinity, east: -Infinity, south: Infinity, north: -Infinity }
  for (let index = 0; index < line.length; index += 2) {
    const [longitude = 0, latitude = 0] = [line[index], line[index + 1]]
    bounds.west = Math.min(bounds.west, longitude)
    bounds.east = Math.max(bounds.east, longitude)
    bounds.south = Math.min(bounds.south, latitude)
    bounds.north = Math.max(bounds.north, latitude)
  }
  return { line, bounds }
}

function backwards(line: Line): number[] {
  const turned: number[] = []
  for (let index = line.length - 2; index >= 0; index -= 2) {
    turned.push(line[index] ?? 0, line[index + 1] ?? 0)
  }
  return turned
}

/** Whether a side is only where a flat map ends, and not an edge of the land. */
const isCut = (x1: number, y1: number, x2: number, y2: number) =>
  (Math.abs(x1) > 179.99 && Math.abs(x2) > 179.99) || (y1 < -89.9 && y2 < -89.9)

function withoutCuts(line: Line): Line[] {
  const parts: number[][] = []
  let part: number[] = []
  for (let index = 2; index < line.length; index += 2) {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = line.slice(index - 2, index + 2)
    if (isCut(x1, y1, x2, y2)) {
      part = []
      continue
    }
    if (part.length === 0) {
      part.push(x1, y1)
      parts.push(part)
    }
    part.push(x2, y2)
  }
  return parts
}

/** The part of the Earth inside a ring, in square degrees at the equator. */
function sizeOf(line: Line): number {
  let sum = 0
  for (let index = 2; index < line.length; index += 2) {
    const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = line.slice(index - 2, index + 2)
    sum += (x2 - x1) * (Math.sin((y1 * Math.PI) / 180) + Math.sin((y2 * Math.PI) / 180))
  }
  return Math.abs(sum / 2) * (180 / Math.PI)
}
