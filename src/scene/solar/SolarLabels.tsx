import type { RefObject } from 'react'
import { SOLAR_BODIES, type SolarBody } from '../../astro/orbits.ts'
import { ON_SKY } from '../../ui/readable.ts'
import { placeLabels } from '../body-labels.ts'
import { writeObject } from '../labelled-objects.ts'
import { RING_RADIUS, type SeenBody } from './solar-camera.ts'
import { toSolarObject } from './solar-model.ts'
import { text } from '../../text/text.ts'

/** How far the ring around what is picked out is from its middle, in pixels. */
const SELECTION_RADIUS = 24

interface Props {
  layer: RefObject<HTMLDivElement | null>
}

/**
 * For each body, a ring that shows while it is too small to see, and its name, as HTML over the canvas.
 * The last ring is for what is picked out. Each starts hidden.
 */
export function SolarLabelLayer({ layer }: Props) {
  return (
    // The list under "Go to" is for screen readers.
    <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {SOLAR_BODIES.map((name) => (
        <div
          key={name}
          hidden
          data-ring={name}
          className="absolute -top-2 -left-2 size-4 rounded-full border-2 border-white"
        />
      ))}
      {SOLAR_BODIES.map((name) => (
        <div
          key={name}
          hidden
          data-label={name}
          data-object={writeObject(toSolarObject(name))}
          className={`absolute top-0 left-0 rounded px-1.5 text-sm whitespace-nowrap ${ON_SKY}`}
        >
          {text.bodies[name]}
        </div>
      ))}
      <div
        hidden
        data-selection
        className="absolute top-0 left-0 size-12 rounded-full border-2 border-dashed border-white outline-1 outline-night"
      />
    </div>
  )
}

/** This changes the page directly, so that the names move in the same frame as the model. */
export function placeSolarLabels(
  layer: HTMLElement,
  seen: readonly SeenBody[],
  areLabelsOn: boolean,
  selected: SolarBody | null,
) {
  const find = (kind: string) => layer.querySelector<HTMLElement>(`[data-${kind}]`)
  for (const name of SOLAR_BODIES) {
    const body = seen.find((one) => one.name === name)
    const ring = find(`ring="${name}"`)
    if (ring) {
      ring.hidden = !body?.needsRing
      if (body) ring.style.transform = `translate(${body.x}px, ${body.y}px)`
    }
    const label = find(`label="${name}"`)
    if (label) label.hidden = !body || !areLabelsOn
  }

  const shown = seen.flatMap((body) => {
    const element = areLabelsOn ? find(`label="${body.name}"`) : null
    if (!element) return []
    const clearance = Math.max(body.radiusPixels, body.needsRing ? RING_RADIUS : 0) + 4
    return [{ element, x: body.x, y: body.y, clearance }]
  })
  // Measure every label before moving any, or the browser would lay the page out again each time.
  const items = shown.map(({ element, ...item }) => ({
    ...item,
    width: element.offsetWidth,
    height: element.offsetHeight,
  }))
  const tops = placeLabels(items)
  shown.forEach(({ element, x }, index) => {
    element.style.transform = `translate(${x}px, ${tops[index]}px) translateX(-50%)`
  })

  const marker = find('selection')
  const chosen = seen.find(({ name }) => name === selected)
  if (!marker) return
  // Something that fills the ring is plain enough without it.
  marker.hidden = !chosen || chosen.radiusPixels > SELECTION_RADIUS - 6
  if (!chosen) return
  marker.style.transform = `translate(${chosen.x}px, ${chosen.y}px) translate(-50%, -50%)`
}
