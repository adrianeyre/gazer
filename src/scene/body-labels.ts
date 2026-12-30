import { boxAround, overlap, type Box } from './boxes.ts'

/** A Sky Object on the screen and its label, in pixels. */
export interface Labelled {
  /** The middle of the object. */
  x: number
  y: number
  /** How far its label must stay from its middle. */
  clearance: number
  width: number
  height: number
}

const GAP = 2

/**
 * Finds the top of each label so that none covers another label or object. Each goes just above its
 * object, or else just below it, or else as far up as it must.
 */
export function placeLabels(items: readonly Labelled[]): number[] {
  const objects = items.map(({ x, y, clearance }) => boxAround(x, y, clearance, clearance))
  const labels: Box[] = []

  return items.map(({ x, y, clearance, width, height }) => {
    const at = (top: number): Box => ({
      left: x - width / 2,
      right: x + width / 2,
      top,
      bottom: top + height,
    })
    const taken = [...objects, ...labels]
    const above = at(y - clearance - height)
    const below = at(y + clearance)

    let label = [above, below].find((box) => !taken.some((other) => overlap(box, other)))
    if (!label) {
      label = above
      // From the lowest up, so that moving above one can only run into those not yet passed.
      for (const other of taken.toSorted((a, b) => b.bottom - a.bottom)) {
        if (overlap(label, other)) label = at(other.top - height - GAP)
      }
    }
    labels.push(label)
    return label.top
  })
}
