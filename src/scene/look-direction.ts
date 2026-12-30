import { shortestTurn, wrapDegrees } from '../astro/angles.ts'
import type { SkyDirection } from '../astro/sky-position.ts'

/** Where the view points. */
export type LookDirection = SkyDirection

const MAX_ELEVATION = 90

/** The height of the view, in degrees of sky. */
export const START_FIELD_OF_VIEW = 60
/** The Moon, half a degree wide, is then a twentieth of the height of the view. */
export const NARROWEST_FIELD_OF_VIEW = 10
/** Any wider, and the edges of the view look badly stretched. */
export const WIDEST_FIELD_OF_VIEW = 90

/** Turns the view, stopping at straight up and straight down so that it never flips over. */
export function turn(
  from: LookDirection,
  azimuthChange: number,
  elevationChange: number,
): LookDirection {
  const elevation = from.elevation + elevationChange
  return {
    azimuth: wrapDegrees(from.azimuth + azimuthChange),
    elevation: Math.min(MAX_ELEVATION, Math.max(-MAX_ELEVATION, elevation)),
  }
}

/** Where the view is part of the way through turning, with `amount` from 0 to 1. It goes the short way. */
export function partWay(from: LookDirection, to: LookDirection, amount: number): LookDirection {
  if (amount >= 1) return { azimuth: to.azimuth, elevation: to.elevation }
  return {
    azimuth: wrapDegrees(from.azimuth + shortestTurn(to.azimuth - from.azimuth) * amount),
    elevation: from.elevation + (to.elevation - from.elevation) * amount,
  }
}

/** Narrows the view to make things this many times larger, or widens it if `times` is under 1. */
export function zoom(fieldOfView: number, times: number): number {
  return Math.min(WIDEST_FIELD_OF_VIEW, Math.max(NARROWEST_FIELD_OF_VIEW, fieldOfView / times))
}
