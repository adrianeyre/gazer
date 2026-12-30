import type { SkyObject } from './sky-object.ts'
import { NAME_DISTANCE, type Candidate, type Point } from './pick.ts'

/** For the `data-object` of a label, so that a tap on the label can find what it names. */
export const writeObject = (object: SkyObject) => JSON.stringify(object)

/** The Sky Objects whose labels are under a tap, which is measured from the top left of the area. */
export function findNamed(area: HTMLElement, tap: Point): Candidate[] {
  const { left, top } = area.getBoundingClientRect()
  return [...area.querySelectorAll<HTMLElement>('[data-object]')].flatMap((label) => {
    if (label.hidden || label.style.visibility === 'hidden') return []
    const box = label.getBoundingClientRect()
    const isUnder =
      tap.x + left >= box.left &&
      tap.x + left <= box.right &&
      tap.y + top >= box.top &&
      tap.y + top <= box.bottom
    if (!isUnder) return []
    // Only `writeObject` writes this.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const object = JSON.parse(label.dataset.object ?? '') as SkyObject
    // The other labels have a backing that hides whatever they cover.
    const isBare = object.kind === 'star' || object.kind === 'constellation'
    return [{ object, distance: isBare ? NAME_DISTANCE : 0 }]
  })
}
