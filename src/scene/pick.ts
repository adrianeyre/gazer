import { Line3, MathUtils, PerspectiveCamera, Vector3, type Matrix4 } from 'three'
import type { SkyDirection } from '../astro/sky-position.ts'
import { faintestVisible, isOverhead } from '../astro/visibility.ts'
import { CONSTELLATIONS } from '../data/catalogs/constellations.ts'
import { STARS } from '../data/catalogs/stars.ts'
import { isSatelliteShown, type Layers } from '../store/layer-store.ts'
import { PIECES } from './constellation-lines.ts'
import { constellationStars } from './frame-stars.ts'
import type { LookView } from './phone-direction.ts'
import { pointCamera, starVector, toScreen, vectorToScreen } from './scene-space.ts'
import { discRadii, markerSize, type SkyBodies } from './sky-bodies.ts'
import { findOutline, outlinePixels, toSkyObject, type SkyAircraft } from './sky-aircraft.ts'
import { markOf, type SkySatellite } from './sky-satellites.ts'
import type { SkyObject } from './sky-object.ts'
import { faintestDrawn, faintestRing } from './star-looks.ts'

/** How far a finger may land from the middle of a small object, in pixels. */
export const REACH = 26
/** A constellation line stops counting this far from its stars, so that they are easy to tap. */
const LINE_GAP = 14
/**
 * A tap on the name of a star or constellation counts as this far from what it names. One on
 * something drawn over the name counts as nearer, and one just beside something as no nearer.
 */
export const NAME_DISTANCE = 8
/** Stars are drawn a few pixels wide. */
const STAR_RADIUS = 4

const STAR_VECTORS = STARS.map(starVector)
const LINES = PIECES.map(
  ({ constellation, from, to }) =>
    [constellation.id, new Line3(starVector(from), starVector(to))] as const,
)

export interface Point {
  x: number
  y: number
}

/** Something that a tap could mean, and how many pixels away it is. */
export interface Candidate {
  object: SkyObject
  distance: number
}

export interface PickView {
  look: LookView & { fieldOfView: number }
  size: { width: number; height: number }
  layers: Layers
  sun: SkyDirection
  /** From `starsToScene`. */
  starTurn: Matrix4
  bodies: SkyBodies
  /** Only those that are Overhead. */
  aircraft: readonly SkyAircraft[]
  satellites: readonly SkySatellite[]
}

/** Keeps the Sky Objects that are within reach of a tap. */
export function collectCandidates(tap: Point, reach: number) {
  const found: Candidate[] = []
  let hasCover = false

  /** `radius` is how large it is drawn. A tap on it means it, and not what it covers. */
  function consider(object: SkyObject, at: Point | null, radius = 0) {
    if (!at) return
    const distance = apart(at, tap)
    if (distance <= radius) {
      hasCover = true
      found.push({ object, distance: (distance / radius) * NAME_DISTANCE })
    } else if (distance <= reach) {
      found.push({ object, distance: Math.max(distance, NAME_DISTANCE) })
    }
  }

  /** `isCovered` says whether the tap was on something, and not just near it. */
  return { found, consider, isCovered: () => hasCover }
}

/** The Sky Objects drawn within reach of a tap. `reach` is for the small ones. */
export function findNear(tap: Point, view: PickView, reach = REACH): Candidate[] {
  const { look, size, layers, sun, starTurn, bodies, aircraft, satellites } = view
  const camera = new PerspectiveCamera(look.fieldOfView, size.width / size.height, 0.1, 1000)
  pointCamera(camera, look.direction, look.fieldOfView, look.roll)
  camera.updateMatrixWorld()
  const degreesPerPixel = look.fieldOfView / size.height
  const { found, consider, isCovered } = collectCandidates(tap, reach)

  if (layers.aircraft) {
    for (const one of aircraft) {
      const pixels = outlinePixels(findOutline(one), one.position.distanceKm, degreesPerPixel)
      consider(toSkyObject(one.aircraft), toScreen(one.position, camera, size), pixels / 2)
    }
  }
  for (const { satellite, position } of satellites) {
    if (!isSatelliteShown(satellite, layers)) continue
    const { catalogueNumber } = satellite
    const at = toScreen(position, camera, size)
    consider({ kind: 'satellite', catalogueNumber }, at, markOf(satellite).pixels / 2)
  }

  const radii = discRadii(bodies.Sun.position, bodies.Moon.position, degreesPerPixel)
  const radiusOf = { Sun: radii.sun / degreesPerPixel, Moon: radii.moon / degreesPerPixel }
  for (const body of Object.values(bodies)) {
    const { name, position } = body
    const isLarge = name === 'Sun' || name === 'Moon'
    if (!isOverhead(position) || !(isLarge || layers.planets)) continue
    const at = toScreen(position, camera, size)
    const radius = isLarge ? radiusOf[name] : markerSize(body, radiusOf.Moon) / 2
    consider({ kind: 'body', name }, at, radius)
  }
  // The stars and lines are behind everything else.
  if (isCovered()) return found

  const limit = faintestVisible(sun.elevation)
  const drawn = faintestDrawn(look.fieldOfView)
  const ring = faintestRing(look.fieldOfView)
  if (layers.stars) {
    // The brightest come first, so nothing after the first that is too faint is drawn.
    const faintest = Math.max(Math.min(limit, drawn), ring)
    for (const [star, { magnitude }] of STARS.entries()) {
      if (magnitude > faintest) break
      const at = STAR_VECTORS[star]?.clone().applyMatrix4(starTurn)
      if (at && at.y > 0)
        consider({ kind: 'star', star }, vectorToScreen(at, camera, size), STAR_RADIUS)
    }
  }
  if (layers.constellations && layers.constellationLines) {
    for (const [id, line] of LINES) {
      const distance = distanceToLine(tap, line.clone().applyMatrix4(starTurn), camera, size)
      if (distance <= reach) found.push({ object: { kind: 'constellation', id }, distance })
    }
    // A tap on empty sky between a constellation's stars means the whole of it.
    const [around] = found.length > 0 ? [] : findAround(tap, starTurn, camera, size)
    if (around) found.push({ object: { kind: 'constellation', id: around }, distance: reach })
  }
  return found
}

const FIGURES = CONSTELLATIONS.map(({ id }) => ({ id, stars: constellationStars(id) }))

/** The constellations whose stars are all round a point of the view, the smallest first. */
function findAround(
  tap: Point,
  starTurn: Matrix4,
  camera: PerspectiveCamera,
  size: { width: number; height: number },
): string[] {
  return FIGURES.flatMap(({ id, stars }) => {
    const places = stars.map((star) => star.clone().applyMatrix4(starTurn))
    if (places.some(({ y }) => y <= 0)) return []
    const points = places.map((place) => project(place, camera, size))
    if (!points.every((point) => point !== null)) return []
    const edge = outline(points)
    return isInside(tap, edge) ? [{ id, area: areaOf(edge) }] : []
  })
    .toSorted((a, b) => a.area - b.area)
    .map(({ id }) => id)
}

/** Which side of the way from `a` to `b` a point is on. Above 0 is one side and below 0 the other. */
const side = (a: Point, b: Point, point: Point) =>
  (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x)

/** The corners of the smallest shape with no dents that holds every point. */
function outline(points: readonly Point[]): Point[] {
  const sorted = points.toSorted((a, b) => a.x - b.x || a.y - b.y)
  const half = (all: readonly Point[]) => {
    const kept: Point[] = []
    for (const point of all) {
      for (;;) {
        const [before, last] = kept.slice(-2)
        if (!before || !last || side(before, last, point) > 0) break
        kept.pop()
      }
      kept.push(point)
    }
    return kept.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.toReversed())]
}

const pairs = (edge: readonly Point[]) =>
  edge.flatMap((from, index) => {
    const to = edge[(index + 1) % edge.length]
    return to ? [[from, to] as const] : []
  })
const isInside = (point: Point, edge: readonly Point[]) =>
  edge.length > 2 && pairs(edge).every(([from, to]) => side(from, to, point) > 0)
const areaOf = (edge: readonly Point[]) =>
  pairs(edge).reduce((sum, [a, b]) => sum + a.x * b.y - b.x * a.y, 0) / 2

/** The nearest of the candidates to the tap. */
export function nearest(candidates: readonly Candidate[]): SkyObject | null {
  const [first] = candidates.toSorted((a, b) => a.distance - b.distance)
  return first?.object ?? null
}

/** How far a tap is from the drawn part of a constellation line, in pixels. */
function distanceToLine(
  tap: Point,
  { start, end }: Line3,
  camera: PerspectiveCamera,
  size: { width: number; height: number },
): number {
  const from = project(start, camera, size)
  const to = project(end, camera, size)
  if (!from || !to) return Infinity
  const length = apart(from, to)
  if (length === 0) return Infinity
  const along = ((tap.x - from.x) * (to.x - from.x) + (tap.y - from.y) * (to.y - from.y)) / length
  // As it is drawn, a short line keeps its middle half.
  const gap = Math.min(LINE_GAP, length / 4)
  const amount = MathUtils.clamp(along, gap, length - gap) / length
  if (new Vector3().lerpVectors(start, end, amount).y <= 0) return Infinity
  return apart(tap, {
    x: MathUtils.lerp(from.x, to.x, amount),
    y: MathUtils.lerp(from.y, to.y, amount),
  })
}

/** Like `vectorToScreen`, but for points outside the view too, as long as they are in front. */
function project(
  point: Vector3,
  camera: PerspectiveCamera,
  { width, height }: { width: number; height: number },
): Point | null {
  const { x, y, z } = point.clone().project(camera)
  return z > 1 ? null : { x: ((x + 1) / 2) * width, y: ((1 - y) / 2) * height }
}

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
