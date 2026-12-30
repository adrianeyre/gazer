/** Below this, movement looks jerky. A phone saving its battery draws 30, which is not a problem. */
export const LOW_FPS = 25
/** How long it must stay low. */
export const LOW_FOR_MS = 10_000

/**
 * A view draws only when something changes, and at rest that is about once a second. After this long
 * with nothing to draw, or a frame this long, as in a hidden tab, start again.
 */
const REST_MS = 500
const LONGEST_FRAME_MS = 2000

/**
 * Watches how long frames take, and calls `onLow` when they have been too slow for a while. Tell it
 * when each frame started, and when the browser was ready for another. It ignores the time between
 * them, because that depends on how often something changes, such as how fast someone presses a key.
 */
export function watchFrameRate(onLow: () => void): (start: number, end: number) => void {
  let since = 0
  let last = -Infinity
  let frames = 0
  let busyMs = 0
  return (start, end) => {
    if (start - last >= REST_MS || end - start >= LONGEST_FRAME_MS) {
      since = start
      frames = 0
      busyMs = 0
    }
    last = end
    if (end - start >= LONGEST_FRAME_MS) return
    frames += 1
    busyMs += end - start
    if (end - since < LOW_FOR_MS) return
    if ((frames * 1000) / busyMs < LOW_FPS) onLow()
    since = end
    frames = 0
    busyMs = 0
  }
}
