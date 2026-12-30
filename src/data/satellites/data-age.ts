const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

/** Data older than this gets a warning. */
export const OLD_AFTER_MS = 48 * HOUR_MS

/** An orbit drifts away from its data, so satellites are hidden further from it than this. */
export const USABLE_FOR_MS = 7 * DAY_MS

/*
 * Ages count from when the data came from CelesTrak. Each orbit in it was worked out a little
 * earlier: at most 28 hours, on 2026-12-29.
 */

/** Whether data is old, by the device's own time. The Observer's time makes no difference. */
export const isOld = (fetchedAt: number, now: number) => now - fetchedAt > OLD_AFTER_MS

/** Whether data can place satellites at the Observer's time, which may be before it or after it. */
export const isUsableAt = (fetchedAt: number, time: number) =>
  Math.abs(time - fetchedAt) <= USABLE_FOR_MS

export const wholeDays = (ms: number) => Math.floor(ms / DAY_MS)
