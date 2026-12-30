import { KM_PER_AU } from 'astronomy-engine'
import { MathUtils, Vector3 } from 'three'
import { findOrbit, SOLAR_BODIES, type SolarBody } from '../../astro/orbits.ts'
import type { Vector } from '../../astro/sky-position.ts'
import type { SkyObject } from '../sky-object.ts'

/*
 * The Sun is at the centre of the model. Y is north of the Earth's orbit. The planets go round
 * anticlockwise, seen from the north. The unit is no real one, and each scale has its own.
 */

/** From the middle to the equator, in kilometres (NASA's planetary fact sheets). */
export const RADIUS_KM: Record<SolarBody, number> = {
  Sun: 695_700,
  Mercury: 2440.5,
  Venus: 6051.8,
  Earth: 6378.1,
  Moon: 1738.1,
  Mars: 3396.2,
  Jupiter: 71_492,
  Saturn: 60_268,
  Uranus: 25_559,
  Neptune: 24_764,
}

/** Neptune is about as far out in both scales, so the whole model fits the same view. */
const TRUE_UNITS_PER_AU = 0.176
/** In the readable scale, being this many astronomical units out would be at the centre. */
const READABLE_START_AU = 0.15
/** How far the readable Moon is from the Earth, on average, and what that really is. */
const READABLE_MOON = 0.16
const MOON_AU = 384_400 / KM_PER_AU
const READABLE_EARTH_RADIUS = 0.07
/** Lower than 1, this makes the sizes more alike. Larger things are still larger. */
const READABLE_SIZE_POWER = 0.35

/** 0 is the readable scale and 1 the true one. In between, it is changing from one to the other. */
export type ScaleAmount = number

/** How large a body is in the model, from its middle to its edge. */
export function modelRadius(name: SolarBody, amount: ScaleAmount): number {
  const real = (RADIUS_KM[name] / KM_PER_AU) * TRUE_UNITS_PER_AU
  const readable =
    READABLE_EARTH_RADIUS * (RADIUS_KM[name] / RADIUS_KM.Earth) ** READABLE_SIZE_POWER
  // The two can differ 10,000 times, so change by the same part in each moment.
  return readable * (real / readable) ** amount
}

/** Puts a point measured from the Sun, or for the Moon from the Earth, into the model. */
export function toModel(name: SolarBody, { x, y, z }: Vector, amount: ScaleAmount): Vector3 {
  const point = new Vector3(y, z, x)
  const distance = point.length()
  if (distance === 0) return point
  const readable =
    name === 'Moon'
      ? (distance / MOON_AU) * READABLE_MOON
      : Math.max(0, Math.log(distance / READABLE_START_AU))
  const real = distance * TRUE_UNITS_PER_AU
  return point.multiplyScalar(MathUtils.lerp(readable, real, amount) / distance)
}

export interface ModelBody {
  name: SolarBody
  at: Vector3
  radius: number
  /** Its orbit, starting and ending where it is. The Sun has none. */
  path: readonly Vector3[]
}

export type SolarModel = Record<SolarBody, ModelBody>

/** The whole model at one time. */
export function findModel(time: Date, amount: ScaleAmount): SolarModel {
  let earth = new Vector3()
  const bodies = SOLAR_BODIES.map((name): [SolarBody, ModelBody] => {
    const radius = modelRadius(name, amount)
    if (name === 'Sun') return [name, { name, at: new Vector3(), radius, path: [] }]
    const orbit = findOrbit(name, time)
    const place = (point: Vector) => {
      const at = toModel(name, point, amount)
      // The Earth comes before the Moon.
      return name === 'Moon' ? at.add(earth) : at
    }
    const at = place(orbit.position)
    if (name === 'Earth') earth = at
    return [name, { name, at, radius, path: orbit.path.map(place) }]
  })
  // `SOLAR_BODIES` holds every name.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return Object.fromEntries(bodies) as SolarModel
}

export const toSolarObject = (name: SolarBody): SkyObject =>
  name === 'Earth' ? { kind: 'earth' } : { kind: 'body', name }

/** Which part of the model a Sky Object is, or null if it is not in it. */
export function solarBodyOf(object: SkyObject): SolarBody | null {
  if (object.kind === 'earth') return 'Earth'
  return object.kind === 'body' ? object.name : null
}
