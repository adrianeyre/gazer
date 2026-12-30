import { MathUtils, Vector3 } from 'three'
import type { SkyDirection } from '../../astro/sky-position.ts'
import type { Aircraft } from '../../data/aircraft/aircraft.ts'
import { findDirection, type AircraftTracks } from '../../data/aircraft/aircraft-track.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { toScene } from '../scene-space.ts'
import { distanceToFill, type SolarLook } from '../solar/solar-camera.ts'

/*
 * The aircraft is at the centre, and 1 from its middle to its furthest part. X is east, Y is up and -Z
 * is north, as in the Sky View, so that it flies the way it really does, lit from where the Sun is.
 */

const FEET_PER_MINUTE_PER_KNOT = 101.27
/** Planes fly with their noses a little up. Helicopters do not. */
const LEVEL_PITCH = 2.5
const STEEPEST = 15
/** Without telling which way it flies, it is shown from here. */
const NO_HEADING = 270

/** What was last heard of the aircraft that is shown, because the feed may lose it at any time. */
let last: Aircraft | null = null

export function findDetailAircraft(
  id: string,
  tracks: AircraftTracks = useAircraftStore.getState().tracks,
): Aircraft | null {
  const now = tracks.get(id)?.aircraft
  if (now) last = now
  return last?.id === id ? last : null
}

/** Which way it points and how far its nose is up, in degrees. */
export function attitudeOf(aircraft: Aircraft | null): { heading: number; pitch: number } {
  if (!aircraft) return { heading: NO_HEADING, pitch: LEVEL_PITCH }
  const heading = aircraft.headingDegrees ?? findDirection(aircraft) ?? NO_HEADING
  if (aircraft.category === 'A7') return { heading, pitch: 0 }
  const { groundSpeedKnots: speed, verticalRateFeetPerMinute: climb } = aircraft
  const slope =
    speed && climb ? MathUtils.radToDeg(Math.atan2(climb, speed * FEET_PER_MINUTE_PER_KNOT)) : 0
  return { heading, pitch: MathUtils.clamp(slope + LEVEL_PITCH, -STEEPEST, STEEPEST) }
}

/** From in front and a little above, on whichever side is in sunlight. */
export function findAircraftLook(
  aircraft: Aircraft | null,
  sun: SkyDirection,
  isWide: boolean,
): { look: SolarLook; nearest: number } {
  const { heading } = attitudeOf(aircraft)
  const nose = toScene({ azimuth: heading, elevation: 0 })
  const right = toScene({ azimuth: heading + 90, elevation: 0 })
  const side = right.dot(toScene(sun)) < 0 ? -1 : 1
  const from = new Vector3()
    .addScaledVector(nose, 0.72)
    .addScaledVector(right, side * 0.7)
    .setY(0.24)
    .normalize()
  return {
    look: {
      azimuth: MathUtils.radToDeg(Math.atan2(from.x, from.z)),
      elevation: MathUtils.radToDeg(Math.asin(from.y)),
      // It is far wider than it is high, so on a wide screen it can come nearer.
      distance: distanceToFill(1, isWide ? 1.05 : 0.95),
    },
    nearest: 0.55,
  }
}
