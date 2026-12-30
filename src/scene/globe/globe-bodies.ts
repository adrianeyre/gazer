import { MathUtils, Vector3 } from 'three'
import { findSpin, positionFromSun, SOLAR_BODIES, type SolarBody } from '../../astro/orbits.ts'
import type { Vector } from '../../astro/sky-position.ts'
import { modelRadius } from '../solar/solar-model.ts'

/** Everything round the Earth that shows once the view is far enough away. */
export type GlobeBodyName = Exclude<SolarBody, 'Earth'>
const NAMES = SOLAR_BODIES.filter((name): name is GlobeBodyName => name !== 'Earth')

/** They fade in between these heights of the camera, in the Earth's radius. */
export const BODIES_FROM = 4
const BODIES_BY = 9
/** From higher than this, planes and satellites would cover all of the Earth, so only it shows. */
export const ONLY_EARTH_FROM = 18

/*
 * Each is in the direction that it really is from the Earth. The distances are squeezed, or the
 * nearest would be 60 times as far away as the Earth is wide, and the furthest 700,000 times.
 */
const MOON_DISTANCE = 9
const NEAREST_PLANET = 14
const PLANET_STEP = 4.6
const NEAREST_AU = 0.25
/** The Sun would cover the inner planets if it were drawn any larger. */
const LARGEST = 2.6
const SIZE = 0.8

export interface GlobeBody {
  name: GlobeBodyName
  at: Vector3
  radius: number
  /** Towards the Sun, in the scene. */
  sunlight: Vector3
}

/** Where the Sun, the Moon and the planets are around the globe, on its axes. */
export function findGlobeBodies(time: Date): GlobeBody[] {
  const { north, meridian } = findSpin('Earth', time)
  const [up, front] = [toVector(north), toVector(meridian)]
  const east = up.clone().cross(front)
  const earth = positionFromSun('Earth', time)
  const place = (name: GlobeBodyName) => {
    const { x, y, z } = positionFromSun(name, time)
    const away = new Vector3(x - earth.x, y - earth.y, z - earth.z)
    const distance =
      name === 'Moon'
        ? MOON_DISTANCE
        : NEAREST_PLANET + PLANET_STEP * Math.log(Math.max(1, away.length() / NEAREST_AU))
    return new Vector3(away.dot(east), away.dot(up), away.dot(front)).setLength(distance)
  }
  const sun = place('Sun')
  return NAMES.map((name) => {
    const at = name === 'Sun' ? sun : place(name)
    return {
      name,
      at,
      radius: Math.min(LARGEST, (SIZE * modelRadius(name, 0)) / modelRadius('Earth', 0)),
      sunlight: sun.clone().sub(at).normalize(),
    }
  })
}

/** How much of the way in they have faded, for how high the camera is. */
export const bodiesShown = (altitude: number) =>
  MathUtils.smoothstep(altitude, BODIES_FROM, BODIES_BY)

/**
 * How large to draw a body, next to its own size. One that the camera would fly through, or that would
 * come between the camera and the Earth, shrinks out of the way.
 */
export function shrinkNear({ at, radius }: GlobeBody, camera: Vector3): number {
  const height = camera.length()
  const way = camera.clone().divideScalar(-height)
  const towards = at.clone().sub(camera)
  const depth = towards.dot(way)
  const near = MathUtils.smoothstep(towards.length(), radius + 1, radius + 7)
  if (depth <= 0 || depth >= height) return near
  const aside = towards.addScaledVector(way, -depth).length()
  // How wide the Earth looks at that depth.
  const earth = (depth / height) * 1.6
  return near * MathUtils.smoothstep(aside, earth + radius, earth + radius * 2.2)
}

const toVector = ({ x, y, z }: Vector) => new Vector3(x, y, z)
