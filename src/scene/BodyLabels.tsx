import type { RefObject } from 'react'
import type { Camera } from 'three'
import { BODIES, type BodyName } from '../astro/solar-system.ts'
import { isOverhead } from '../astro/visibility.ts'
import { ON_SKY } from '../ui/readable.ts'
import { boxAround, type Box } from './boxes.ts'
import { placeLabels } from './body-labels.ts'
import { toScreen } from './scene-space.ts'
import { writeObject } from './labelled-objects.ts'
import type { SkyBodies } from './sky-bodies.ts'
import { text } from '../text/text.ts'

/** The names of the Sun, Moon and planets, as HTML over the canvas. Each starts hidden. */
export function BodyLabelLayer({ layer }: { layer: RefObject<HTMLDivElement | null> }) {
  return (
    // The list of the sky as text is for screen readers (#95).
    <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {BODIES.map((name) => (
        <div
          key={name}
          hidden
          data-object={writeObject({ kind: 'body', name })}
          className={`absolute top-0 left-0 rounded px-1.5 text-center text-sm whitespace-nowrap ${ON_SKY}`}
        >
          <div>{text.bodies[name]}</div>
          <div className="text-xs" />
        </div>
      ))}
    </div>
  )
}

export interface BodyFilter {
  isDrawn?: (name: BodyName) => boolean
  areLabelsOn?: boolean
}

/**
 * Puts each label beside its object, and says why if the object is not Visible. This changes the page
 * directly, so that the labels move in the same frame as the sky. Gives back the parts of the screen
 * that the objects and their labels cover.
 */
export function placeBodyLabels(
  layer: HTMLElement,
  bodies: SkyBodies | null,
  /** How far each label must be from the middle of its object, in pixels. */
  clearance: (name: BodyName) => number,
  camera: Camera,
  size: { width: number; height: number },
  /** Which are drawn, and which of those have a label. */
  { isDrawn = () => true, areLabelsOn = true }: BodyFilter = {},
): Box[] {
  const shown = BODIES.flatMap((name, index) => {
    const element = layer.children[index]
    if (!(element instanceof HTMLElement)) return []
    const body = bodies?.[name]
    const isUp = body && isOverhead(body.position) && isDrawn(name)
    const middle = isUp ? toScreen(body.position, camera, size) : null
    element.hidden = middle === null || !areLabelsOn
    if (!body || !middle) return []

    const { visibility } = body
    const reason = visibility.isVisible ? '' : text.notVisible[visibility.reason]
    const line = element.lastElementChild
    // Writing the same text again would make the browser lay the page out again.
    if (line && line.textContent !== reason) line.textContent = reason
    return [{ element, ...middle, clearance: clearance(name) }]
  })

  // Measure every label before moving any, for the same reason.
  const items = shown.map(({ element, ...item }) => ({
    ...item,
    width: element.offsetWidth,
    height: element.offsetHeight,
  }))
  const tops = placeLabels(items)
  shown.forEach(({ element, x }, index) => {
    element.style.transform = `translate(${x}px, ${tops[index]}px) translateX(-50%)`
  })
  return items.flatMap(({ x, y, width, height, ...item }, index) => [
    boxAround(x, y, item.clearance, item.clearance),
    ...(areLabelsOn ? [boxAround(x, (tops[index] ?? 0) + height / 2, width / 2, height / 2)] : []),
  ])
}
