import { Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { shortestTurn, toDegrees, toRadians, wrapDegrees } from '../astro/angles.ts'
import type { Compass, PhoneReading } from '../data/phone-sensor.ts'
import type { LookDirection } from './look-direction.ts'

/** Where the view points, and how far its top leans to the left, in degrees. */
export interface LookView {
  direction: LookDirection
  roll: number
}

type Angles = Pick<PhoneReading, 'alpha' | 'beta' | 'gamma'>

const UP = new Vector3(0, 1, 0)
const OUT_OF_THE_SCREEN = new Vector3(0, 0, 1)
/** From a phone lying flat, whose back faces down, to a camera that looks at the horizon. */
const OUT_OF_THE_BACK = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)

/** The turn, in the scene, from a phone lying flat with its top to the north to how it is held. */
export function toAttitude({ alpha, beta, gamma }: Angles): Quaternion {
  return new Quaternion().setFromEuler(
    new Euler(toRadians(beta), toRadians(alpha), toRadians(-gamma), 'YXZ'),
  )
}

/**
 * What someone sees who looks through the phone. `screenAngle` is how far the page has turned to stay
 * upright, and `clockwise` turns the view round without tilting it. Both are in degrees.
 */
export function toView(attitude: Quaternion, screenAngle: number, clockwise: number): LookView {
  const turned = new Quaternion()
    .setFromAxisAngle(UP, -toRadians(clockwise))
    .multiply(attitude)
    .multiply(OUT_OF_THE_BACK)
    .multiply(new Quaternion().setFromAxisAngle(OUT_OF_THE_SCREEN, -toRadians(screenAngle)))
  // The same order as `pointCamera`.
  const { x, y, z } = new Euler().setFromQuaternion(turned, 'YXZ')
  return {
    direction: { azimuth: wrapDegrees(-toDegrees(y)), elevation: toDegrees(x) },
    roll: toDegrees(z),
  }
}

/** The screen's normal, upwards, where an iPhone starts to measure its heading from behind. */
const FACE_DOWN = -Math.SQRT1_2
/** Near there, it is not certain which way it measured. */
const FACE_DOWN_MARGIN = 0.05

/**
 * What to add to an iPhone's `alpha` to measure it from magnetic north.
 *
 * Its heading is not that of its top edge, nor of its camera. It is the turn that is left once the
 * phone is laid flat by the shortest way, so it changes when the phone leans to one side. When the
 * screen faces down by more than 45 degrees, it is the same for the phone turned over. Apple does not
 * document this. It was measured on a real iPhone: https://github.com/AR-js-org/locar.js/pull/39
 */
export function northFromCompass(
  { alpha, beta, gamma }: Angles,
  heading: number,
  /** The last answer, which settles the uncertain cases. */
  before: number | null,
): number {
  const [sinB, cosB] = [Math.sin(toRadians(beta / 2)), Math.cos(toRadians(beta / 2))]
  const [sinG, cosG] = [Math.sin(toRadians(gamma / 2)), Math.cos(toRadians(gamma / 2))]
  const north = (y: number, x: number) =>
    shortestTurn(-heading - alpha - 2 * toDegrees(Math.atan2(y, x)))
  const faceUp = north(sinB * sinG, cosB * cosG)
  const faceDown = north(sinB * cosG, -cosB * sinG)

  const normal = Math.cos(toRadians(beta)) * Math.cos(toRadians(gamma))
  if (before !== null && Math.abs(normal - FACE_DOWN) < FACE_DOWN_MARGIN) {
    const isDownNearer =
      Math.abs(shortestTurn(faceDown - before)) < Math.abs(shortestTurn(faceUp - before))
    return isDownNearer ? faceDown : faceUp
  }
  return normal < FACE_DOWN ? faceDown : faceUp
}

/** How slowly to trust the compass over the gyroscope, which is steadier but drifts. */
const COMPASS_TIME_MS = 2000
/** The compass lags behind a phone that turns faster than this, in degrees a second. */
const FAST_TURN = 30
/** A compass that suddenly disagrees by this much is ignored, unless it keeps doing so. */
const STRAY = 45
const STRAY_FOR_MS = 500
/** An iPhone may measure `alpha` from somewhere else after a gap, as when the page was hidden. */
const GAP_MS = 1000

/** A compass that may be out by more degrees than this is no help in finding things. */
const POOR_ACCURACY = 25
/** How long the accuracy must stay poor, or good, before saying so. */
const ACCURACY_FOR_MS = 2000

export interface TrackedPhone {
  /** From `toAttitude`, with magnetic north as north. */
  attitude: Quaternion
  isCompassPoor: boolean
}

/** Makes a function to give every reading to, in order. It works out how the phone is held. */
export function createPhoneTracker(): (reading: PhoneReading) => TrackedPhone {
  let before: { attitude: Quaternion; time: number } | null = null
  /** What to add to `alpha`, once known. */
  let north: number | null = null
  let isNorthOld = false
  let strayMs = 0
  let isCompassPoor = false
  let accuracySince: number | null = null

  function followCompass(reading: PhoneReading, { heading }: Compass, turned: number, ms: number) {
    if (north === null || isNorthOld) {
      north = northFromCompass(reading, heading, null)
      isNorthOld = false
      strayMs = 0
      return
    }
    if (ms <= 0 || turned / (ms / 1000) > FAST_TURN) return
    const now = northFromCompass(reading, heading, north)
    const change = shortestTurn(now - north)
    strayMs = Math.abs(change) > STRAY ? strayMs + ms : 0
    if (strayMs > STRAY_FOR_MS) {
      north = now
      strayMs = 0
    } else if (strayMs === 0) {
      north += change * easing(ms, COMPASS_TIME_MS)
    }
  }

  return (reading) => {
    const { compass, time } = reading
    const raw = toAttitude(reading)
    const ms = before ? time - before.time : 0
    if (ms > GAP_MS) isNorthOld = true

    const hasHeading = compass !== null && compass.accuracy >= 0
    if (hasHeading) {
      const turned = before ? toDegrees(raw.angleTo(before.attitude)) : 0
      followCompass(reading, compass, turned, ms)
    }
    before = { attitude: raw, time }

    // Android phones do not say how accurate they are.
    const isPoorNow = compass !== null && (!hasHeading || compass.accuracy > POOR_ACCURACY)
    if (isPoorNow === isCompassPoor) accuracySince = null
    else accuracySince ??= time
    if (accuracySince !== null && time - accuracySince >= ACCURACY_FOR_MS) {
      isCompassPoor = isPoorNow
      accuracySince = null
    }

    const attitude = north === null ? raw : toAttitude({ ...reading, alpha: reading.alpha + north })
    return { attitude, isCompassPoor }
  }
}

/** Small movements are mostly a trembling hand, so they are smoothed for longer than large ones. */
const STILL_TIME_MS = 200
const MOVING_TIME_MS = 30
/** The view may not be drawn for a while. One step should still be a small one. */
const LONGEST_STEP_MS = 100
/** Too small to see, in degrees. */
const SETTLED = 0.01

/** Moves the view towards how the phone is held. Gives back `to` itself once there. */
export function easeAttitude(from: Quaternion, to: Quaternion, elapsedMs: number): Quaternion {
  const away = toDegrees(from.angleTo(to))
  if (away < SETTLED) return to
  const time = MOVING_TIME_MS + STILL_TIME_MS / (1 + 2 * away)
  return from.clone().slerp(to, easing(Math.min(elapsedMs, LONGEST_STEP_MS), time))
}

/** How much of the way to go in this many milliseconds, so that any frame rate looks the same. */
const easing = (elapsedMs: number, time: number) =>
  MathUtils.clamp(1 - Math.exp(-elapsedMs / time), 0, 1)
