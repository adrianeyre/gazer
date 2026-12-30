/* When NOAA's pictures of the Earth are taken, and so what each is called (PRD 5.7). */

const MINUTE = 60_000
/** Each satellite scans the whole Earth this often, on the hour and every ten minutes after. */
const SCAN_EVERY = 10 * MINUTE
/** On 2026-12-29, nearly all of ten days of pictures came 14 to 16 minutes after their scan began. */
const PUBLISHED_AFTER = 15 * MINUTE

/** How long to wait before looking for another picture, whether or not the last look found one. */
export const LOOK_EVERY = 10 * MINUTE
/** A picture older than this is marked as old. */
export const OLD_AFTER = 60 * MINUTE

/** The scans that NOAA should have published in the last hour, the newest first. */
export function recentScans(now: number): number[] {
  const newest = Math.floor((now - PUBLISHED_AFTER) / SCAN_EVERY) * SCAN_EVERY
  const scans: number[] = []
  for (let scan = newest; now - scan <= OLD_AFTER; scan -= SCAN_EVERY) scans.push(scan)
  return scans
}
