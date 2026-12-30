import type { RefObject } from 'react'
import { cityLandmark } from '../../store/city-store.ts'
import { OUTLINED } from '../../ui/readable.ts'
import type { Box } from '../boxes.ts'
import { MOST_CITY_NAMES, placeCityNames, type ShownCity } from './globe-cities.ts'

/** The least space between two names, in pixels. */
const GAP = 2

/** The names of Cities, as HTML over the canvas. `writeCityNames` fills them in. */
export function CityNameLayer({ layer }: { layer: RefObject<HTMLDivElement | null> }) {
  return (
    // The list of Landmarks is for screen readers.
    <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: MOST_CITY_NAMES }, (_, index) => (
        <div
          key={index}
          // Unlike `hidden`, this lets the browser measure it.
          style={{ visibility: 'hidden' }}
          className={`absolute top-0 left-0 w-max text-[0.6875rem] leading-tight whitespace-nowrap text-white data-[capital]:font-semibold data-[picked]:underline data-[picked]:underline-offset-4 ${OUTLINED}`}
        />
      ))}
    </div>
  )
}

/**
 * Writes the names of the first of the Cities that there is room for, in the same frame as the globe
 * moves. Names stay off every mark, even of a City whose own name does not fit.
 */
export function writeCityNames(
  layer: HTMLElement,
  shown: readonly ShownCity[],
  most: number,
  size: { width: number; height: number },
  /** Parts of the screen to keep clear. */
  taken: readonly Box[],
  picked: string | null,
) {
  const elements = [...layer.children].filter((element) => element instanceof HTMLElement)
  const wanted = shown.slice(0, Math.min(most, elements.length))

  // Keep each name in the same element, so that its text and size seldom change.
  const byLandmark = new Map(elements.map((element) => [element.dataset.landmark, element]))
  const ids = new Set(wanted.map(({ city }) => cityLandmark(city)))
  const free = elements.filter(({ dataset }) => !ids.has(dataset.landmark ?? ''))
  const names = wanted.flatMap((one) => {
    const id = cityLandmark(one.city)
    const element = byLandmark.get(id) ?? free.pop()
    if (!element) return []
    if (element.dataset.landmark !== id) {
      element.dataset.landmark = id
      element.textContent = one.city.name
      element.toggleAttribute('data-capital', one.city.isCapital)
    }
    element.toggleAttribute('data-picked', id === picked)
    return [{ one, element }]
  })
  for (const element of free) element.style.visibility = 'hidden'

  // Measure every name before moving any, or the browser would lay the page out again each time.
  const sizes = names.map(({ element }) => ({
    across: element.offsetWidth / 2 + GAP,
    up: element.offsetHeight / 2 + GAP / 2,
  }))
  const boxes = placeCityNames(shown, sizes, taken, size)
  names.forEach(({ element }, index) => {
    const box = boxes[index]
    element.style.visibility = box ? 'visible' : 'hidden'
    if (box) element.style.transform = `translate(${box.left + GAP}px, ${box.top + GAP / 2}px)`
  })
}
