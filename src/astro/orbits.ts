import {
  Body,
  GeoMoonState,
  HelioState,
  KM_PER_AU,
  MakeTime,
  MassProduct,
  RotateState,
  RotateVector,
  Rotation_EQJ_ECL,
  RotationAxis,
  Vector as AstroVector,
} from 'astronomy-engine'
import { toRadians } from './angles.ts'
import type { Vector } from './sky-position.ts'
import type { BodyName } from './solar-system.ts'

/** Everything in the Solar System View, outwards from the Sun. */
export const SOLAR_BODIES = [
  'Sun',
  'Mercury',
  'Venus',
  'Earth',
  'Moon',
  'Mars',
  'Jupiter',
  'Saturn',
  'Uranus',
  'Neptune',
] as const satisfies readonly (BodyName | 'Earth')[]
export type SolarBody = (typeof SOLAR_BODIES)[number]
/** Whatever goes round something else: the Moon round the Earth, and the planets round the Sun. */
export type Orbiter = Exclude<SolarBody, 'Sun'>

const TO_ECLIPTIC = Rotation_EQJ_ECL()
const ORBIT_POINTS = 240

/** Where something is and how it moves, in astronomical units and days. */
interface Motion {
  position: Vector
  velocity: Vector
}

/**
 * Where something is, measured from what it goes round. The axes stay still: Z is north of the
 * Earth's orbit in the year 2000, and X points to where the Sun is at the March equinox.
 */
function findMotion(name: Orbiter, time: Date): Motion {
  const state = RotateState(
    TO_ECLIPTIC,
    name === 'Moon' ? GeoMoonState(time) : HelioState(Body[name], time),
  )
  return {
    position: { x: state.x, y: state.y, z: state.z },
    velocity: { x: state.vx, y: state.vy, z: state.vz },
  }
}

/** One turn round the Sun or the Earth, on the axes of `findMotion`. */
export interface Orbit {
  /** Where the body is now. */
  position: Vector
  /** The whole ellipse. It starts and ends exactly at `position`. */
  path: readonly Vector[]
}

/**
 * The ellipse that a body would follow from now on if nothing but what it goes round pulled on it. It
 * goes exactly through the body, and changes only slowly.
 */
export function findOrbit(name: Orbiter, time: Date): Orbit {
  const { position, velocity } = findMotion(name, time)
  const pull = MassProduct(name === 'Moon' ? Body.Earth : Body.Sun) + MassProduct(Body[name])
  const distance = length(position)
  const axis = cross(position, velocity)
  // Towards the nearest point of the orbit, and as long as the orbit is far from a circle.
  const stretch = add(scale(cross(velocity, axis), 1 / pull), scale(position, -1 / distance))
  const eccentricity = length(stretch)
  const longHalf = 1 / (2 / distance - dot(velocity, velocity) / pull)
  const shortHalf = longHalf * Math.sqrt(1 - eccentricity ** 2)
  const along = scale(stretch, 1 / eccentricity)
  const across = scale(cross(axis, along), 1 / length(axis))
  const start = Math.atan2(
    dot(position, across) / shortHalf,
    dot(position, along) / longHalf + eccentricity,
  )

  const path = Array.from({ length: ORBIT_POINTS + 1 }, (_, index) => {
    if (index % ORBIT_POINTS === 0) return position
    const angle = start + (index / ORBIT_POINTS) * 2 * Math.PI
    return add(
      scale(along, longHalf * (Math.cos(angle) - eccentricity)),
      scale(across, shortHalf * Math.sin(angle)),
    )
  })
  return { position, path }
}

/** Where something is, measured from the Sun, on the axes of `findOrbit`, in astronomical units. */
export function positionFromSun(name: SolarBody, time: Date): Vector {
  if (name === 'Sun') return { x: 0, y: 0, z: 0 }
  const { position } = findMotion(name, time)
  return name === 'Moon' ? add(findMotion('Earth', time).position, position) : position
}

/**
 * How something is turned: which way its north pole points, and which way the point at 0 degrees of
 * latitude and longitude on its maps does. The axes are those of `findOrbit`.
 */
export function findSpin(name: SolarBody, time: Date): { north: Vector; meridian: Vector } {
  const { north, ra, spin } = RotationAxis(Body[name], time)
  // Where its equator crosses the Earth's, going north. The spin is measured from there.
  const crossing = { x: -Math.sin(toRadians(ra * 15)), y: Math.cos(toRadians(ra * 15)), z: 0 }
  const meridian = add(
    scale(crossing, Math.cos(toRadians(spin))),
    scale(cross(north, crossing), Math.sin(toRadians(spin))),
  )
  return { north: toEcliptic(north, time), meridian: toEcliptic(meridian, time) }
}

/** Turns a direction from the axes of the Earth's equator to those of `findOrbit`. */
export function toEcliptic({ x, y, z }: Vector, time: Date): Vector {
  const turned = RotateVector(TO_ECLIPTIC, new AstroVector(x, y, z, MakeTime(time)))
  return { x: turned.x, y: turned.y, z: turned.z }
}

/** How far a planet is from the Sun. */
export const distanceFromSunKm = (name: Exclude<Orbiter, 'Moon'>, time: Date): number =>
  length(findMotion(name, time).position) * KM_PER_AU

/** How far something is from the middle of the Earth. */
export function distanceFromEarthKm(name: BodyName, time: Date): number {
  if (name === 'Moon') return length(findMotion('Moon', time).position) * KM_PER_AU
  const earth = positionFromSun('Earth', time)
  return length(add(positionFromSun(name, time), scale(earth, -1))) * KM_PER_AU
}

/** Which way a planet's north pole points, which is square to its rings. */
export function findNorth(name: 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune', time: Date): Vector {
  const { x, y, z } = RotateVector(TO_ECLIPTIC, RotationAxis(Body[name], time).north)
  return { x, y, z }
}

const dot = (a: Vector, b: Vector) => a.x * b.x + a.y * b.y + a.z * b.z
const length = (a: Vector) => Math.hypot(a.x, a.y, a.z)
const scale = ({ x, y, z }: Vector, by: number): Vector => ({ x: x * by, y: y * by, z: z * by })
const add = (a: Vector, b: Vector): Vector => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z })
const cross = (a: Vector, b: Vector): Vector => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
})
