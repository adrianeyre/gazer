/** Part of the screen, in pixels from its top left. */
export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

/** Boxes that only touch do not overlap. */
export function overlap(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}

/** The box around a point, reaching this far to each side and this far up and down. */
export function boxAround(x: number, y: number, across: number, up: number): Box {
  return { left: x - across, right: x + across, top: y - up, bottom: y + up }
}
