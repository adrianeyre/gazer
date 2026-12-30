import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { shortestTurn } from '../../astro/angles.ts'
import type { Ring } from '../../data/landmarks/land-map.ts'
import { LOWEST_ALTITUDE } from '../../store/globe-store.ts'
import type { Box } from '../boxes.ts'
import type { Rect } from '../free-area.ts'
import {
  lookFor,
  placeToGlobe,
  pixelsPerUnit,
  pointGlobeCamera,
  type GlobeLook,
} from './globe-space.ts'

interface Size {
  width: number
  height: number
}

/** How much of the free part of the view the Landmark fills. The rest is a margin around it. */
const FILLS = 0.86
/** Each try halves the heights that are left, and the last changes are less than a pixel. */
const TRIES = 16
/** How many times to centre it at each height. */
const CENTRINGS = 6
/** Enough of its points to know its size. */
const MOST_POINTS = 400
/** From further, a continent would be too small to see well. */
const FURTHEST = 5
/** The edge of the Earth shows nothing well, so a Landmark is kept this far inside it, in radians. */
const INSIDE_EDGE = 0.06

/** What to fit in the view. For a City, it is a single point. */
interface Outline {
  rings: readonly Pick<Ring, 'line'>[]
}

/**
 * Where to look from so that a Landmark is as large as fits in `free`, which is a part of a view of
 * `size`. It is moved aside by turning the Earth. If that would take part of a continent out of sight,
 * the Earth itself is moved aside.
 */
export function frameLandmark(
  { rings }: Outline,
  size: Size,
  free: Rect,
  /** Never from nearer than this. */
  lowest = LOWEST_ALTITUDE,
): GlobeLook | null {
  const points = samplePoints(rings)
  if (points.length === 0) return null
  const middle = middleOf(points)
  const radius = Math.max(...points.map((point) => point.angleTo(middle)))
  const wanted: Rect = {
    x: free.x + (free.width * (1 - FILLS)) / 2,
    y: free.y + (free.height * (1 - FILLS)) / 2,
    width: free.width * FILLS,
    height: free.height * FILLS,
  }
  const lookFrom = (altitude: number) => centre(points, middle, radius, altitude, size, wanted)

  let [low, high] = [lowest, FURTHEST]
  const nearest = lookFrom(low)
  if (nearest.fits) return nearest.look
  for (let index = 0; index < TRIES; index += 1) {
    // Halfway in how large things look, and not in height.
    const between = Math.sqrt(low * high)
    if (lookFrom(between).fits) high = between
    else low = between
  }
  const turned = lookFrom(high)
  return turned.fits ? turned.look : moveAside(points, middle, radius, size, wanted)
}

/** Looks straight at the Landmark, with the Earth moved so that it is in the middle of what is free. */
function moveAside(
  points: readonly Vector3[],
  middle: Vector3,
  radius: number,
  size: Size,
  wanted: Rect,
): GlobeLook {
  const camera = new PerspectiveCamera()
  // From here, all of it is just inside the edge of the Earth.
  const lowest = 1 / Math.cos(Math.min(radius + INSIDE_EDGE, 1.4)) - 1
  let look: GlobeLook = { ...lookFor(middle), altitude: Math.max(LOWEST_ALTITUDE, lowest) }
  for (;;) {
    pointGlobeCamera(camera, look, size)
    const { left, right, top, bottom } = boxOf(points, camera, size)
    const isSmall = right - left <= wanted.width && bottom - top <= wanted.height
    if (isSmall || look.altitude > FURTHEST) {
      const across = wanted.x + wanted.width / 2 - (left + right) / 2
      const down = wanted.y + wanted.height / 2 - (top + bottom) / 2
      return {
        ...look,
        shift: { right: (across / size.width) * 2, up: (-down / size.height) * 2 },
      }
    }
    look = { ...look, altitude: look.altitude * 1.05 }
  }
}

/** Turns the Earth at one height until the Landmark is in the middle of what is free. */
function centre(
  points: readonly Vector3[],
  middle: Vector3,
  radius: number,
  altitude: number,
  size: Size,
  wanted: Rect,
): { look: GlobeLook; fits: boolean } {
  const camera = new PerspectiveCamera()
  const horizon = Math.acos(1 / (1 + altitude)) - INSIDE_EDGE
  /** How far the view may turn from the Landmark's own middle. */
  const most = Math.max(0, horizon - radius)
  let over = middle.clone()
  let look: GlobeLook = { ...lookFor(over), altitude }
  if (radius > horizon) return { look, fits: false }

  for (let index = 0; ; index += 1) {
    pointGlobeCamera(camera, look, size)
    const { left, right, top, bottom } = boxOf(points, camera, size)
    if (index === CENTRINGS) {
      const fits =
        left >= wanted.x &&
        right <= wanted.x + wanted.width &&
        top >= wanted.y &&
        bottom <= wanted.y + wanted.height
      return { look, fits }
    }
    // How far its middle is from the middle of what is free, along the ground.
    const pixel = 1 / pixelsPerUnit(altitude, size)
    const east = ((left + right) / 2 - (wanted.x + wanted.width / 2)) * pixel
    const south = ((top + bottom) / 2 - (wanted.y + wanted.height / 2)) * pixel
    const next = camera.position
      .clone()
      .normalize()
      .addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld, 0), limit(east))
      .addScaledVector(new Vector3().setFromMatrixColumn(camera.matrixWorld, 1), limit(-south))
      .normalize()
    const turned = next.angleTo(middle)
    over =
      turned > most
        ? middle
            .clone()
            .lerp(next, most / turned)
            .normalize()
        : next
    look = { ...lookFor(over), altitude }
  }
}

const limit = (step: number) => MathUtils.clamp(step, -0.5, 0.5)

/** The part of the view that points are in, even if it is outside what shows. */
function boxOf(points: readonly Vector3[], camera: PerspectiveCamera, size: Size): Box {
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity }
  const seen = new Vector3()
  for (const point of points) {
    seen.copy(point).project(camera)
    const [x, y] = [((seen.x + 1) / 2) * size.width, ((1 - seen.y) / 2) * size.height]
    box.left = Math.min(box.left, x)
    box.right = Math.max(box.right, x)
    box.top = Math.min(box.top, y)
    box.bottom = Math.max(box.bottom, y)
  }
  return box
}

function samplePoints(rings: Outline['rings']): Vector3[] {
  const total = rings.reduce((sum, { line }) => sum + line.length / 2, 0)
  const step = Math.max(1, Math.floor(total / MOST_POINTS))
  const points: Vector3[] = []
  for (const { line } of rings) {
    for (let index = 0; index < line.length; index += 2 * step) {
      const [longitude = 0, latitude = 0] = [line[index], line[index + 1]]
      points.push(placeToGlobe({ latitude, longitude, heightKm: 0 }))
    }
  }
  return points
}

/** About the middle of the smallest circle that holds every point. */
function middleOf(points: readonly Vector3[]): Vector3 {
  const middle = new Vector3()
  for (const point of points) middle.add(point)
  if (middle.lengthSq() < 1e-6) return points[0]?.clone() ?? middle
  middle.normalize()
  for (let index = 1; index <= 60; index += 1) {
    const furthest = points.reduce((a, b) =>
      a.distanceToSquared(middle) > b.distanceToSquared(middle) ? a : b,
    )
    // Each step is smaller than the one before, so that it settles.
    middle.lerp(furthest, 1 / (index + 1)).normalize()
  }
  return middle
}

/** Whether the globe is still where it was turned to. */
export const isStillAt = (look: GlobeLook, target: Partial<GlobeLook>) =>
  isSame(look.latitude, target.latitude) &&
  Math.abs(shortestTurn(look.longitude - (target.longitude ?? NaN))) < SAME &&
  isSame(look.altitude, target.altitude)

const SAME = 1e-4
const isSame = (a: number, b = NaN) => Math.abs(a - b) < SAME
