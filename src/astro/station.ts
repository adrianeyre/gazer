import { toEcliptic } from './orbits.ts'
import type { Place } from './place.ts'
import {
  directionToEarthFixed,
  earthFixedToInertial,
  EARTH_TURN,
  skyToEarthFixed,
  type EastNorthUp,
  type SkyPosition,
  type Vector,
} from './sky-position.ts'

/** Which way a space station is turned. The axes are those of `findOrbit`, and each is 1 long. */
export interface StationAxes {
  /** Away from the Earth. */
  up: Vector
  /** The way it flies, level with the ground below. */
  forward: Vector
}

/**
 * Finds how a space station is turned from where the Observer sees it. It keeps the same side to the
 * Earth, and the same end in front.
 */
export function findStationAxes(
  { position, motion }: { position: SkyPosition; motion: EastNorthUp },
  observer: Place,
  time: Date,
): StationAxes {
  const at = skyToEarthFixed(position, observer)
  const past = directionToEarthFixed(motion, observer)
  // The Observer turns with the Earth, so that is part of the movement they see.
  const moving = { x: past.x - EARTH_TURN * at.y, y: past.y + EARTH_TURN * at.x, z: past.z }
  const up = unit(at)
  const climb = moving.x * up.x + moving.y * up.y + moving.z * up.z
  const level = {
    x: moving.x - climb * up.x,
    y: moving.y - climb * up.y,
    z: moving.z - climb * up.z,
  }
  const turn = (vector: Vector) => toEcliptic(earthFixedToInertial(vector, time), time)
  return { up: turn(up), forward: turn(unit(level)) }
}

function unit({ x, y, z }: Vector): Vector {
  const length = Math.hypot(x, y, z)
  return { x: x / length, y: y / length, z: z / length }
}
