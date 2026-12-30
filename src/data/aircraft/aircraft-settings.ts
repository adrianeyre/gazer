/**
 * How often to ask for aircraft. The source allows each network 100 requests a day, so these give
 * about 90 minutes of watching (PRD 5.1).
 */
export const POLLING = {
  /** At first. */
  fastIntervalMs: 30_000,
  /** How long to watch at that rate before slowing down. */
  fastForMs: 10 * 60_000,
  slowIntervalMs: 60_000,
}

/** An aircraft that has not been heard from for this long fades out. */
export const FORGET_AFTER_MS = 150_000
/** How long fading out takes. */
export const FADE_MS = 5000
/** How long an aircraft takes to move from where it was thought to be to where it turns out to be. */
export const BLEND_MS = 5000
