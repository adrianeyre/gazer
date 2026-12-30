import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { toDegrees } from '../../astro/angles.ts'
import type { Position } from '../../astro/place.ts'
import { FLATTENING } from '../../astro/sky-position.ts'
import { continentAt, landAt, type LandMap, type LandShape } from '../../data/landmarks/land-map.ts'
import { isContinent, type LandmarkId } from '../../data/landmarks/landmarks.ts'
import type { Point } from '../pick.ts'
import { pixelsPerUnit, pointGlobeCamera, type GlobeLook } from './globe-space.ts'
import { areContinentsMeant } from './land-names.ts'

interface Size {
  width: number
  height: number
}

const KM_PER_DEGREE = 111.2
/** The shapes end at the pole, so a place there could count as just outside them. */
const NEAREST_POLE = 89.99
/** A land whose largest part looks smaller than this, in pixels, is hard to hit. */
const HARD_TO_HIT = 44
/**
 * A tap on one land can mean a tiny one inside it or beside it, such as Vatican City or Monaco. It must
 * be this near, and this small next to the other, so that most of the other can always be picked.
 */
const BESIDE_KM = 25
const BESIDE_PART = 0.05

/** The place on the ground at a point of the view, or null if that is in space. */
export function placeUnder(tap: Point, look: GlobeLook, size: Size): Position | null {
  const camera = new PerspectiveCamera()
  pointGlobeCamera(camera, look, size)
  // Stretched so that the Earth is a perfect ball.
  const stretch = new Vector3(1, 1 / (1 - FLATTENING), 1)
  const from = camera.position.clone().multiply(stretch)
  const way = new Vector3((tap.x / size.width) * 2 - 1, 1 - (tap.y / size.height) * 2, 0.5)
    .unproject(camera)
    .multiply(stretch)
    .sub(from)
    .normalize()
  const middle = -from.dot(way)
  const inside = middle ** 2 - (from.lengthSq() - 1)
  if (middle < 0 || inside < 0) return null
  const { x, y, z } = from.addScaledVector(way, middle - Math.sqrt(inside))
  const longitude = toDegrees(Math.atan2(x, z))
  return {
    // On the ball, `y` was already divided by this once.
    latitude: MathUtils.clamp(
      toDegrees(Math.atan2(y / (1 - FLATTENING), Math.hypot(x, z))),
      -NEAREST_POLE,
      NEAREST_POLE,
    ),
    // The shapes are cut there, and what is on the cut belongs to its east.
    longitude: longitude === 180 ? -180 : longitude,
  }
}

/** The Landmark that a tap on the ground means, or null for the sea and for space. */
export function findLandmark(
  map: LandMap,
  tap: Point,
  look: GlobeLook,
  size: Size,
  reach: number,
): LandmarkId | null {
  if (!areContinentsMeant(look.altitude)) return findLand(map, tap, look, size, reach)
  const position = placeUnder(tap, look, size)
  return position && continentAt(map, position)
}

/** The same, but never a continent apart from Antarctica, however high the view is. */
export function findLand(
  map: LandMap,
  tap: Point,
  look: GlobeLook,
  size: Size,
  reach: number,
): LandmarkId | null {
  const position = placeUnder(tap, look, size)
  if (!position) return null
  const degreesPerPixel = toDegrees(1 / pixelsPerUnit(look.altitude, size))
  const land = landAt(map, position)
  const around = land === null ? undefined : map.shapes.get(land)
  const within = reach * degreesPerPixel
  const small = around
    ? findSmall(map, position, degreesPerPixel, {
        within: Math.min(within, BESIDE_KM / KM_PER_DEGREE),
        largest: around.size * BESIDE_PART,
      })
    : findSmall(map, position, degreesPerPixel, { within, largest: Infinity })
  return small?.id ?? land
}

/** The nearest land that is near enough, and too small on the screen to hit. */
function findSmall(
  map: LandMap,
  position: Position,
  degreesPerPixel: number,
  { within, largest }: { within: number; largest: number },
) {
  let nearest: LandShape | null = null
  let least = within
  for (const shape of map.shapes.values()) {
    if (isContinent(shape.id) || shape.size > largest) continue
    const parts = partsOf(shape)
    if ((parts[0]?.radius ?? 0) * 2 > HARD_TO_HIT * degreesPerPixel) continue
    for (const part of parts) {
      const away = Math.max(0, degreesApart(position, part) - part.radius)
      if (away >= least) continue
      least = away
      nearest = shape
    }
  }
  return nearest
}

interface Part extends Position {
  /** From its middle to its corners, in degrees. */
  radius: number
}

const parts = new WeakMap<LandShape, Part[]>()

/** The middle and size of each island or other part of a land, the largest first. */
function partsOf(shape: LandShape): Part[] {
  const known = parts.get(shape)
  if (known) return known
  const made = shape.rings
    .map(({ bounds: { west, east, south, north } }) => {
      const latitude = (south + north) / 2
      const across = (east - west) * Math.cos(MathUtils.degToRad(latitude))
      return {
        latitude,
        longitude: (west + east) / 2,
        radius: Math.hypot(across, north - south) / 2,
      }
    })
    .toSorted((a, b) => b.radius - a.radius)
  parts.set(shape, made)
  return made
}

function degreesApart(a: Position, b: Position): number {
  const [north, otherNorth] = [a, b].map(({ latitude }) => MathUtils.degToRad(latitude))
  const east = MathUtils.degToRad(b.longitude - a.longitude)
  const up = MathUtils.degToRad(b.latitude - a.latitude)
  const part =
    Math.sin(up / 2) ** 2 +
    Math.cos(north ?? 0) * Math.cos(otherNorth ?? 0) * Math.sin(east / 2) ** 2
  return toDegrees(2 * Math.asin(Math.min(1, Math.sqrt(part))))
}

/** The Landmark whose name is under a tap, which is measured from the top left of the area. */
export function findNameUnder(area: HTMLElement, tap: Point): LandmarkId | null {
  const { left, top } = area.getBoundingClientRect()
  const [x, y] = [tap.x + left, tap.y + top]
  for (const name of area.querySelectorAll<HTMLElement>('[data-landmark]')) {
    if (name.style.visibility === 'hidden') continue
    const box = name.getBoundingClientRect()
    if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) {
      return name.dataset.landmark ?? null
    }
  }
  return null
}
