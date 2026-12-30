import { wrapDegrees } from './angles.ts'
import { text } from '../text/text.ts'

export interface CompassPoint {
  short: string
  name: string
  /** Clockwise from true north, in degrees. */
  azimuth: number
}

export const COMPASS_POINTS: readonly CompassPoint[] = text.compass.map((point, index) => ({
  ...point,
  azimuth: index * 45,
}))

export function nearestCompassPoint(azimuth: number): CompassPoint {
  const index = Math.round(wrapDegrees(azimuth) / 45) % COMPASS_POINTS.length
  // The index is always within the list.
  // oxlint-disable-next-line typescript/no-non-null-assertion
  return COMPASS_POINTS[index]!
}
