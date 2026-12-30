import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import { toDegrees } from '../../astro/angles.ts'
import type { Place, Position } from '../../astro/place.ts'
import {
  EQUATOR_RADIUS_KM,
  FLATTENING,
  toEarthFixed,
  type Vector,
} from '../../astro/sky-position.ts'

/*
 * The centre of the Earth is at the centre of the scene. Y goes through the North Pole, and Z through
 * 0 degrees of longitude on the equator. One unit is the Earth's radius at the equator. The Earth
 * stays still, and the camera and the Sun go round it.
 */

/** How much of the shorter side of the screen the view covers, in degrees. */
const FIELD_OF_VIEW = 40
/** How far away the camera can see: past the satellites that keep pace with the Earth. */
const FURTHEST = 60
/** Beyond the Earth, there must be room for the planets on its far side, and the stars behind them. */
const BEYOND = 320

export const kmToGlobe = (km: number) => km / EQUATOR_RADIUS_KM

/** Turns kilometres on axes that turn with the Earth into a point in the scene. */
export const toGlobe = ({ x, y, z }: Vector, target = new Vector3()) =>
  target.set(y, z, x).divideScalar(EQUATOR_RADIUS_KM)

export const placeToGlobe = (place: Place) => toGlobe(toEarthFixed(place))

/** The way that is straight up at a place. */
export function upAt({ latitude, longitude }: Position): Vector3 {
  const north = MathUtils.degToRad(latitude)
  const east = MathUtils.degToRad(longitude)
  return new Vector3(
    Math.cos(north) * Math.sin(east),
    Math.sin(north),
    Math.cos(north) * Math.cos(east),
  )
}

/** What the view is centred on. The latitude is the angle at the centre of the Earth. */
export interface GlobeLook extends Position {
  /** How far the camera is above the surface, in the Earth's radius. */
  altitude: number
  /**
   * How far the middle of the Earth is moved to the right and up, next to half of the view. It makes
   * room for a card beside a whole continent, which cannot be turned aside without going out of sight.
   */
  shift?: Shift | undefined
}

export interface Shift {
  right: number
  up: number
}

/** What to centre the view on to have this point in the middle. */
export const lookFor = ({ x, y, z }: Vector3): Position => ({
  latitude: toDegrees(Math.atan2(y, Math.hypot(x, z))),
  longitude: toDegrees(Math.atan2(x, z)),
})

interface Size {
  width: number
  height: number
}

/** Points a camera at the centre of the Earth from above a place, with north at the top. */
export function pointGlobeCamera(
  camera: PerspectiveCamera,
  { latitude, longitude, altitude, shift }: GlobeLook,
  { width, height }: Size,
) {
  camera.position.copy(upAt({ latitude, longitude }).multiplyScalar(1 + altitude))
  camera.rotation.set(MathUtils.degToRad(-latitude), MathUtils.degToRad(longitude), 0, 'YXZ')
  const halfHeight = halfView() * Math.max(1, height / width)
  camera.fov = toDegrees(2 * Math.atan(halfHeight))
  camera.aspect = width / height
  // As far as it can be, because that is what keeps the surface from flickering.
  camera.near = altitude / 20
  camera.far = Math.max(FURTHEST, altitude + BEYOND)
  camera.updateProjectionMatrix()
  if (shift) {
    // The same as `setViewOffset`, without its sizes in pixels.
    camera.projectionMatrix.elements[8] -= shift.right
    camera.projectionMatrix.elements[9] -= shift.up
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  }
  camera.updateMatrixWorld()
}

const halfView = () => Math.tan(MathUtils.degToRad(FIELD_OF_VIEW / 2))

/** How many pixels wide something in the middle of the view is, for its size in the scene. */
export const pixelsPerUnit = (altitude: number, { width, height }: Size) =>
  Math.min(width, height) / (2 * altitude * halfView())

/** Whether the Earth is between the camera and a point. */
export const isBehindEarth = (point: Vector3, camera: Vector3) => behindEarthFrom(camera)(point)

/** The same for many points. It makes no objects for each, as there can be 17,000 in a frame. */
export function behindEarthFrom(camera: Vector3): (point: Vector3) => boolean {
  // Stretched so that the Earth is a perfect ball.
  const stretch = new Vector3(1, 1 / (1 - FLATTENING), 1)
  const from = camera.clone().multiply(stretch)
  const way = new Vector3()
  const nearest = new Vector3()
  return (point) => {
    way.copy(point).multiply(stretch).sub(from)
    // Where the line of sight comes nearest to the middle of the Earth.
    const amount = -from.dot(way) / way.lengthSq()
    if (amount <= 0 || amount >= 1) return false
    return nearest.copy(from).addScaledVector(way, amount).lengthSq() < 1 - 1e-6
  }
}
