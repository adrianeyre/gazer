import { MathUtils, Matrix4, Vector3, type Camera, type PerspectiveCamera } from 'three'
import type { Place } from '../astro/place.ts'
import {
  equatorialToSky,
  fromJ2000,
  type Equatorial,
  type SkyDirection,
} from '../astro/sky-position.ts'

/*
 * The Observer stands at the centre of the scene, which uses X for east, Y for up and -Z for north.
 * These are distances from the Observer, in no real unit. The ground hides whatever is beyond it, so
 * every Sky Object must be further away than the ground, and the dome behind them all.
 */
export const LINES_DISTANCE = 9
export const GROUND_DISTANCE = 10
/** Aircraft are nearer than anything else in the sky. */
export const AIRCRAFT_DISTANCE = 60
export const SATELLITES_DISTANCE = 65
/** The planets come in front of the Moon, which is drawn too large and would cover them. */
export const PLANETS_DISTANCE = 70
export const MOON_DISTANCE = 78
export const SUN_DISTANCE = 82
export const STARS_DISTANCE = 90
export const DOME_DISTANCE = 100

/** The lower half of a sphere, for `SphereGeometry`. Its edge is exactly on the horizon. */
export const GROUND_SHAPE = [
  GROUND_DISTANCE,
  64,
  16,
  0,
  Math.PI * 2,
  Math.PI / 2,
  Math.PI / 2,
] as const

/** Turns a direction in the Observer's sky into a point in the scene. */
export function toScene({ azimuth, elevation }: SkyDirection, distance = 1): Vector3 {
  const east = MathUtils.degToRad(azimuth)
  const up = MathUtils.degToRad(elevation)
  return new Vector3(
    Math.sin(east) * Math.cos(up),
    Math.sin(up),
    -Math.cos(east) * Math.cos(up),
  ).multiplyScalar(distance)
}

/**
 * Points a camera in a direction. `fieldOfView` is the view's height. The horizon is level unless
 * there is a `roll`, which leans the top of the camera to the left.
 */
export function pointCamera(
  camera: PerspectiveCamera,
  { azimuth, elevation }: SkyDirection,
  fieldOfView: number,
  roll = 0,
) {
  // Turning before tilting (YXZ) keeps the horizon level.
  camera.rotation.set(
    MathUtils.degToRad(elevation),
    MathUtils.degToRad(-azimuth),
    MathUtils.degToRad(roll),
    'YXZ',
  )
  camera.fov = fieldOfView
  camera.updateProjectionMatrix()
}

/** Where a direction appears in a view, in pixels from its top left, or null if it is out of view. */
export function toScreen(
  direction: SkyDirection,
  camera: Camera,
  size: { width: number; height: number },
): { x: number; y: number } | null {
  return vectorToScreen(toScene(direction), camera, size)
}

/** The same, for a point in the scene. */
export function vectorToScreen(
  point: Vector3,
  camera: Camera,
  { width, height }: { width: number; height: number },
): { x: number; y: number } | null {
  const { x, y, z } = point.clone().project(camera)
  // Points behind the camera come out with z above 1.
  if (z > 1 || Math.abs(x) > 1 || Math.abs(y) > 1) return null
  return { x: ((x + 1) / 2) * width, y: ((1 - y) / 2) * height }
}

/**
 * The turn that carries every star from its J2000 position, as `starVector` gives it, to its place
 * in the scene. One turn does for them all, so a time that runs fast costs no more than a still one.
 */
export function starsToScene(place: Place, time: Date): Matrix4 {
  const axis = (rightAscension: number, declination: number) =>
    toScene(equatorialToSky(fromJ2000({ rightAscension, declination }, time), place, time))
  return new Matrix4().makeBasis(axis(0, 0), axis(90, 0), axis(0, 90))
}

/** A star's J2000 direction, with X towards 0 and Y towards 90 degrees of right ascension. */
export function starVector({ rightAscension, declination }: Equatorial): Vector3 {
  const around = MathUtils.degToRad(rightAscension)
  const up = MathUtils.degToRad(declination)
  return new Vector3(Math.cos(up) * Math.cos(around), Math.cos(up) * Math.sin(around), Math.sin(up))
}
