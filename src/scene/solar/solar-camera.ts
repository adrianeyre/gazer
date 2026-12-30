import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import { REACH, collectCandidates, type Candidate, type Point } from '../pick.ts'
import { vectorToScreen } from '../scene-space.ts'
import type { SolarBody } from '../../astro/orbits.ts'
import { toSolarObject, type ModelBody, type ScaleAmount, type SolarModel } from './solar-model.ts'

/** How much of the shorter side of the screen the view covers, in degrees. */
const FIELD_OF_VIEW = 40
const HALF_VIEW = Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2))
const FURTHEST = 400

/** What is in the middle of the view, and from where it is seen. */
export interface SolarLook {
  /** Which side of the middle the camera is on, in degrees. */
  azimuth: number
  /** How far north of the middle the camera is, in degrees. 90 looks straight down. */
  elevation: number
  /** How far the camera is from the middle, in the model's units. */
  distance: number
}

interface Size {
  width: number
  height: number
}

/**
 * Points a camera at the middle of the scene. Whatever is looked at must be moved there, because in
 * the true scale a planet is too small, and too far from the Sun, for a graphics card to place.
 */
export function pointSolarCamera(
  camera: PerspectiveCamera,
  { azimuth, elevation, distance }: SolarLook,
  { width, height }: Size,
) {
  const up = MathUtils.degToRad(elevation)
  const around = MathUtils.degToRad(azimuth)
  camera.position
    .set(Math.cos(up) * Math.sin(around), Math.sin(up), Math.cos(up) * Math.cos(around))
    .multiplyScalar(distance)
  camera.rotation.set(-up, around, 0, 'YXZ')
  camera.fov = MathUtils.radToDeg(2 * Math.atan(HALF_VIEW * Math.max(1, height / width)))
  camera.aspect = width / height
  camera.near = distance / 100
  camera.far = FURTHEST
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}

/** How far away the camera must be for something this large to fill this part of the view. */
export const distanceToFill = (radius: number, part: number) => radius / (HALF_VIEW * part)

/** A body as it is on the screen, in pixels. */
export interface SeenBody extends Point {
  name: SolarBody
  /** Where it is in the scene, and how large it is drawn there. */
  at: Vector3
  radius: number
  radiusPixels: number
  /** Too small to see, so it has a ring around it instead. */
  needsRing: boolean
}

/** Anything smaller than this many pixels from its middle to its edge gets a ring. */
const SMALLEST_SEEN = 3
/** In the readable scale, nothing is drawn smaller than this, however far away. */
const SMALLEST_READABLE = 3.5
export const RING_RADIUS = 8

/** Finds how large each body is drawn, once the model is moved so that `middle` is in the middle. */
export function measureBodies(
  model: SolarModel,
  middle: Vector3,
  amount: ScaleAmount,
  camera: PerspectiveCamera,
  size: Size,
) {
  const pixelsPerSlope = Math.min(size.width, size.height) / (2 * HALF_VIEW)
  return Object.values(model).map((body: ModelBody) => {
    const at = body.at.clone().sub(middle)
    const depth = -at.clone().applyMatrix4(camera.matrixWorldInverse).z
    const pixels = depth > 0 ? pixelsPerSlope / depth : 0
    const least = pixels > 0 ? (SMALLEST_READABLE * (1 - amount)) / pixels : 0
    const radius = Math.max(body.radius, least)
    return { name: body.name, at, depth, radius, radiusPixels: radius * pixels }
  })
}

/** The bodies whose middles can be seen: on the screen, and not behind another. */
export function seeBodies(
  bodies: ReturnType<typeof measureBodies>,
  camera: PerspectiveCamera,
  size: Size,
): SeenBody[] {
  const placed = bodies.flatMap((body) => {
    const point = body.depth > 0 ? vectorToScreen(body.at, camera, size) : null
    return point ? [{ ...body, ...point, needsRing: body.radiusPixels < SMALLEST_SEEN }] : []
  })
  return placed.filter(
    (body) =>
      !placed.some(
        (other) =>
          other.depth < body.depth &&
          !other.needsRing &&
          Math.hypot(other.x - body.x, other.y - body.y) < other.radiusPixels,
      ),
  )
}

/** The bodies within reach of a tap. */
export function findNearInSolar(tap: Point, seen: readonly SeenBody[], reach = REACH): Candidate[] {
  const { found, consider } = collectCandidates(tap, reach)
  for (const body of seen) {
    consider(toSolarObject(body.name), body, body.needsRing ? 0 : body.radiusPixels)
  }
  return found
}
