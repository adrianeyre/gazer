import { shortestTurn } from '../../astro/angles.ts'
import { KM_PER_NM, travel } from '../../astro/great-circle.ts'
import type { Place } from '../../astro/place.ts'
import { BLEND_MS, FADE_MS, FORGET_AFTER_MS } from './aircraft-settings.ts'
import type { Aircraft } from './aircraft.ts'

const KM_PER_FOOT = 0.0003048
const HOUR_MS = 3_600_000
const MINUTE_MS = 60_000

/** An aircraft in the air, with what is needed to work out where it is between updates. */
export interface AircraftTrack {
  /** The latest update. */
  aircraft: Aircraft
  /** When the aircraft was at the position in the update. */
  seenAt: number
  heightKm: number
  /** How far the last estimate before this update was from the first one after it. */
  shift: Place
  /** When this update arrived. The shift then shrinks to nothing. */
  updatedAt: number
}

export type AircraftTracks = ReadonlyMap<string, AircraftTrack>

const NO_SHIFT: Place = { latitude: 0, longitude: 0, heightKm: 0 }

/**
 * Brings the tracks up to date with an answer from the source. An aircraft that is missing from it is
 * kept until it is due to be forgotten. One on the ground, or at an unknown height, is left out.
 */
export function updateTracks(
  tracks: AircraftTracks,
  aircraft: readonly Aircraft[],
  fetchedAt: number,
): AircraftTracks {
  const updated = new Map([...tracks].filter(([, track]) => opacityAt(track, fetchedAt) > 0))
  for (const latest of aircraft) {
    const before = updated.get(latest.id)
    const heightKm = findHeightKm(latest) ?? before?.heightKm
    if (latest.onGround || heightKm === undefined) {
      updated.delete(latest.id)
      continue
    }
    const track: AircraftTrack = {
      aircraft: latest,
      seenAt: fetchedAt - (latest.positionAgeSeconds ?? 0) * 1000,
      heightKm,
      shift: NO_SHIFT,
      updatedAt: fetchedAt,
    }
    // The source can send an older position than last time.
    if (before && before.seenAt > track.seenAt) continue
    if (before) track.shift = difference(estimatePlace(before, fetchedAt), reckon(track, fetchedAt))
    updated.set(latest.id, track)
  }
  return updated
}

/** Where the aircraft should be, blending from the estimates before the latest update. */
export function estimatePlace(track: AircraftTrack, time: number): Place {
  const { latitude, longitude, heightKm } = reckon(track, time)
  const { shift, updatedAt } = track
  const amount = 1 - smoothStep((time - updatedAt) / BLEND_MS)
  return {
    latitude: Math.min(90, Math.max(-90, latitude + shift.latitude * amount)),
    longitude: shortestTurn(longitude + shift.longitude * amount),
    heightKm: heightKm + shift.heightKm * amount,
  }
}

/** From 1 down to 0 as an aircraft that is no longer heard from fades out. */
export function opacityAt({ seenAt }: AircraftTrack, time: number): number {
  return 1 - Math.min(1, Math.max(0, (time - seenAt - FORGET_AFTER_MS) / FADE_MS))
}

/** The direction the aircraft flies in, clockwise from true north, or null if it is unknown. */
export function findDirection({ trackDegrees, headingDegrees }: Aircraft): number | null {
  // Wind makes these differ by a few degrees. The track is the way it really moves.
  return trackDegrees ?? headingDegrees
}

/** Carries on from the latest update, in a straight line at the same speed and climb rate. */
function reckon({ aircraft, seenAt, heightKm }: AircraftTrack, time: number): Place {
  const { latitude, longitude, groundSpeedKnots, verticalRateFeetPerMinute } = aircraft
  const direction = findDirection(aircraft)
  // There is no telling where it has gone since, so leave it where it was.
  if (groundSpeedKnots === null || direction === null) return { latitude, longitude, heightKm }
  const flown = (groundSpeedKnots * KM_PER_NM * (time - seenAt)) / HOUR_MS
  const climbed = ((verticalRateFeetPerMinute ?? 0) * KM_PER_FOOT * (time - seenAt)) / MINUTE_MS
  return {
    ...travel({ latitude, longitude }, direction, flown),
    // One that was landing when last heard from does not go underground.
    heightKm: Math.max(Math.min(heightKm, 0), heightKm + climbed),
  }
}

function findHeightKm({
  geometricAltitudeFeet,
  barometricAltitudeFeet,
}: Aircraft): number | undefined {
  const feet = geometricAltitudeFeet ?? barometricAltitudeFeet
  return feet === null ? undefined : feet * KM_PER_FOOT
}

const difference = (from: Place, to: Place): Place => ({
  latitude: from.latitude - to.latitude,
  longitude: shortestTurn(from.longitude - to.longitude),
  heightKm: from.heightKm - to.heightKm,
})

function smoothStep(amount: number): number {
  const within = Math.min(1, Math.max(0, amount))
  return within * within * (3 - 2 * within)
}
