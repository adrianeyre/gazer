import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { findSpin, positionFromSun, type SolarBody } from '../../astro/orbits.ts'
import type { Place } from '../../astro/place.ts'
import type { Vector } from '../../astro/sky-position.ts'
import { findStationAxes } from '../../astro/station.ts'
import type { DetailObject as AnyObject } from '../../store/detail-store.ts'
import { findSatellite } from '../../store/satellite-store.ts'
import { distanceToFill, type SolarLook } from '../solar/solar-camera.ts'
import { solarBodyOf } from '../solar/solar-model.ts'

/*
 * The object is at the centre, and 1 from its middle to its edge. For the Sun, the Moon and the
 * planets, Y is north of the Earth's orbit, as in the Solar System View, so that each leans as it
 * really does. For a satellite, Y is away from the Earth, X is behind it and Z is to its left.
 */

/** Planes have a scene of their own, in `aircraft-scene.ts`. */
export type SpaceObject = Exclude<AnyObject, { kind: 'aircraft' }>

export interface DetailScene {
  /** From the axes of the Solar System View to those of this one, for the stars. */
  stars: Quaternion
  /** How the object is turned. Its own Y is its north pole, and X is 0 degrees of longitude. */
  turn: Quaternion
  /** Towards the Sun, or for the Sun itself, towards the Earth. */
  sunlight: Vector3
  /** Towards the Earth, if it is not the Earth or in orbit around it. */
  earth: Vector3 | null
  /** False in the Earth's shadow. */
  isSunlit: boolean
  /** The Earth below a satellite, or null if it is not known where that is. */
  ground: { turn: Quaternion; radius: number } | null
}

const EARTH_RADIUS_KM = 6371

const toVector = ({ x, y, z }: Vector) => new Vector3(y, z, x)

export function findDetailScene(object: SpaceObject, place: Place | null, time: Date): DetailScene {
  const name = solarBodyOf(object)
  return name ? findBodyScene(name, time) : findSatelliteScene(object, place, time)
}

function findBodyScene(name: SolarBody, time: Date): DetailScene {
  const at = toVector(positionFromSun(name, time))
  const earth =
    name === 'Earth' ? null : toVector(positionFromSun('Earth', time)).sub(at).normalize()
  const { north, meridian } = findSpin(name, time)
  const [x, y] = [toVector(meridian), toVector(north)]
  return {
    stars: new Quaternion(),
    turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y))),
    sunlight: name === 'Sun' && earth ? earth.clone() : at.negate().normalize(),
    earth,
    isSunlit: true,
    ground: null,
  }
}

function findSatelliteScene(object: SpaceObject, place: Place | null, time: Date): DetailScene {
  const sighting =
    object.kind === 'satellite' && place && findSatellite(object.catalogueNumber, place, time)
  const sun = toVector(positionFromSun('Earth', time)).negate().normalize()
  const still = { turn: new Quaternion(), earth: null }
  if (!sighting) {
    // Nobody knows which way it is turned, so light it from where it is easy to see.
    const sunlight = new Vector3(-0.5, 0.7, 0.5).normalize()
    return { ...still, stars: new Quaternion(), sunlight, isSunlit: true, ground: null }
  }
  const { up, forward } = findStationAxes(sighting, place, time)
  const [x, y] = [toVector(forward).negate(), toVector(up)]
  const stars = new Quaternion()
    .setFromRotationMatrix(new Matrix4().makeBasis(x, y, x.clone().cross(y)))
    .invert()
  return {
    ...still,
    stars,
    sunlight: sun.applyQuaternion(stars),
    isSunlit: sighting.isSunlit,
    ground: {
      turn: stars.clone().multiply(findBodyScene('Earth', time).turn),
      // Next to how far the satellite is from the middle of the Earth.
      radius: EARTH_RADIUS_KM / (EARTH_RADIUS_KM + sighting.heightKm),
    },
  }
}

/** The rings need room, and so does the Sun's glow. Jupiter's are too faint to make it much smaller. */
const FILLS: Partial<Record<SolarBody, number>> = {
  Sun: 0.6,
  Jupiter: 0.68,
  Saturn: 0.42,
  Uranus: 0.46,
  Neptune: 0.39,
}

/** How much of the shorter side of the screen it fills on arrival, and how near one may go. */
function framingOf(object: SpaceObject): { distance: number; nearest: number } {
  if (object.kind === 'satellite') return { distance: distanceToFill(1, 0.95), nearest: 0.7 }
  const name = solarBodyOf(object)
  return { distance: distanceToFill(1, (name && FILLS[name]) ?? 0.84), nearest: 1.25 }
}

/**
 * Where to look from at first. It is the side seen from the Earth, moved round until at least half of
 * what shows is in sunlight, or a new Moon would be only a dark disc.
 */
export function findFirstLook(
  object: SpaceObject,
  { earth, sunlight }: DetailScene,
): { look: SolarLook; nearest: number } {
  const { distance, nearest } = framingOf(object)
  const from = earth?.clone() ?? firstSide(object, sunlight)
  const towardsSun = from.dot(sunlight)
  if (towardsSun < 0) from.addScaledVector(sunlight, -towardsSun).normalize()
  return {
    look: {
      azimuth: MathUtils.radToDeg(Math.atan2(from.x, from.z)),
      elevation: MathUtils.radToDeg(Math.asin(MathUtils.clamp(from.y, -1, 1))),
      distance,
    },
    nearest,
  }
}

function firstSide(object: SpaceObject, sunlight: Vector3): Vector3 {
  // From above and in front, on the side in sunlight, where a satellite is easiest to make out.
  if (object.kind === 'satellite') {
    return new Vector3(-0.6, 0.45, sunlight.z < 0 ? -0.75 : 0.75).normalize()
  }
  return sunlight
    .clone()
    .applyAxisAngle(new Vector3(0, 1, 0), MathUtils.degToRad(40))
    .normalize()
}
