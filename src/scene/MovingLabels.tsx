import type { RefObject } from 'react'
import type { Camera, Vector3 } from 'three'
import { ON_SKY } from '../ui/readable.ts'
import { boxAround, type Box } from './boxes.ts'
import { writeObject } from './labelled-objects.ts'
import { vectorToScreen } from './scene-space.ts'
import type { SkyObject } from './sky-object.ts'
import { fitNames } from './sky-names.ts'

/** The space between a Sky Object and its label, in pixels. */
const GAP = 2

/** What to write beside a Sky Object that moves. */
export interface MovingLabel {
  object: SkyObject
  name: string
  /** A smaller second line, or nothing. */
  detail?: string
  /** Where the object is in the scene. */
  at: Vector3
  opacity: number
  /** How far the label must be from the middle of the object, in pixels. */
  clearance: number
}

interface Props {
  layer: RefObject<HTMLDivElement | null>
  /** The most labels it can hold. */
  most: number
}

/** Labels for a few moving Sky Objects, as HTML over the canvas. `placeMovingLabels` fills them in. */
export function MovingLabelLayer({ layer, most }: Props) {
  return (
    // The list of the sky as text is for screen readers (#95).
    <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: most }, (_, index) => (
        <div
          key={index}
          // Unlike `hidden`, this lets the browser measure it.
          style={{ visibility: 'hidden' }}
          className={`absolute top-0 left-0 rounded px-1.5 text-center text-xs whitespace-nowrap ${ON_SKY}`}
        >
          <div />
          <div className="text-[0.625rem]" />
        </div>
      ))}
    </div>
  )
}

/**
 * Puts a label by each Sky Object that there is room for. The most important come first in `wanted`.
 * This changes the page directly, so that the labels move in the same frame as the sky. Gives back
 * the parts of the screen that the labels cover.
 */
export function placeMovingLabels(
  layer: HTMLElement,
  wanted: readonly MovingLabel[],
  camera: Camera,
  size: { width: number; height: number },
  /** Parts of the screen to keep clear. */
  taken: readonly Box[],
): Box[] {
  const elements = [...layer.children].filter((element) => element instanceof HTMLElement)
  const shown = wanted.flatMap((one) => {
    const middle = vectorToScreen(one.at, camera, size)
    return middle ? [{ ...one, ...middle, clearance: one.clearance + GAP }] : []
  })

  // Keep each object's label in the same element, so that its text and size seldom change.
  const written = new Set(shown.map(({ object }) => writeObject(object)))
  const free = elements.filter(({ dataset }) => !written.has(dataset.object ?? ''))
  const labels = shown.flatMap((one) => {
    const object = writeObject(one.object)
    const element = elements.find(({ dataset }) => dataset.object === object) ?? free.pop()
    if (!element) return []
    element.dataset.object = object
    write(element.firstElementChild, one.name)
    write(element.lastElementChild, one.detail ?? '')
    return [{ ...one, element }]
  })
  for (const element of free) element.style.visibility = 'hidden'

  // Measure every label before moving any, or the browser would lay the page out again each time.
  const places = labels.map(({ x, y, element, clearance: away }) => {
    const across = element.offsetWidth / 2
    const up = element.offsetHeight / 2
    return [
      boxAround(x, y + away + up, across, up),
      boxAround(x, y - away - up, across, up),
      boxAround(x + away + across, y, across, up),
      boxAround(x - away - across, y, across, up),
    ].filter(
      // Half a name is worse than none.
      ({ left, right, top, bottom }) =>
        left >= 0 && top >= 0 && right <= size.width && bottom <= size.height,
    )
  })
  const boxes = fitNames(places, taken)
  labels.forEach(({ element, opacity }, index) => {
    const box = boxes[index]
    element.style.visibility = box ? 'visible' : 'hidden'
    if (!box) return
    element.style.transform = `translate(${box.left}px, ${box.top}px)`
    element.style.opacity = String(opacity)
  })
  return boxes.filter((box) => box !== null)
}

/** Writing the same text again would make the browser lay the page out again. */
function write(line: Element | null, text: string) {
  if (line && line.textContent !== text) line.textContent = text
}
