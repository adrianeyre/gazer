export const toRadians = (degrees: number) => (degrees * Math.PI) / 180
export const toDegrees = (radians: number) => (radians * 180) / Math.PI

/** Brings any angle into the range from 0 up to, but not including, 360. */
export function wrapDegrees(degrees: number): number {
  const wrapped = ((degrees % 360) + 360) % 360
  // Adding 360 to a tiny negative angle can round up to exactly 360.
  return wrapped === 360 ? 0 : wrapped
}

/** The same turn the short way round: from -180 up to, but not including, 180. */
export function shortestTurn(degrees: number): number {
  return wrapDegrees(degrees + 180) - 180
}
