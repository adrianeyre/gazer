import type { Vector3 } from 'three'
import { inertialToEarthFixed } from '../../astro/sky-position.ts'
import type { Trail, TrailPoint } from '../../data/satellites/trail.ts'
import { placeToGlobe, toGlobe } from './globe-space.ts'

/** Just clear of the ground, so that the curve of the Earth between two points does not hide it. */
const TRACK_HEIGHT_KM = 12

export interface TrailLines {
  /** The path through space, for one orbit before the time and one after. */
  orbit: Vector3[]
  /** The path straight below it on the ground, for one orbit before the time. */
  before: Vector3[]
  /** The same for one orbit after. */
  after: Vector3[]
}

// Each is where the satellite is overhead at that point's own time, as the Earth turns meanwhile.
const onGround = ({ ground }: TrailPoint) => placeToGlobe({ ...ground, heightKm: TRACK_HEIGHT_KM })

/** The lines to draw for a satellite at one time. */
export function findTrailLines({ points, periodMs }: Trail, time: number): TrailLines {
  const now = new Date(time)
  // Turned by the same amount throughout, so that the orbit is a ring that goes through the satellite.
  const inSpace = ({ orbit }: TrailPoint) => toGlobe(inertialToEarthFixed(orbit, now))
  return {
    orbit: cut(points, inSpace, time - periodMs, time + periodMs),
    before: cut(points, onGround, time - periodMs, time),
    after: cut(points, onGround, time, time + periodMs),
  }
}

/** The part of a line between two times, with its ends exactly at them if it reaches that far. */
function cut(
  points: readonly TrailPoint[],
  place: (point: TrailPoint) => Vector3,
  from: number,
  to: number,
): Vector3[] {
  const first = points.findIndex(({ time }) => time > from)
  if (first === -1) return []
  const end = points.findIndex(({ time }) => time >= to)
  const last = end === -1 ? points.length : end
  // In the scene rather than by longitude, so the 180 degree line and the poles need no special care.
  const between = (index: number, time: number) => {
    const [before, after] = [points[index - 1], points[index]]
    if (!before || !after) return []
    const amount = (time - before.time) / (after.time - before.time)
    return [place(before).lerp(place(after), amount)]
  }
  return [...between(first, from), ...points.slice(first, last).map(place), ...between(last, to)]
}
