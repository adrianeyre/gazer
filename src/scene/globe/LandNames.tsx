import type { RefObject } from 'react'
import type { Camera } from 'three'
import { toRadians } from '../../astro/angles.ts'
import type { LandMap } from '../../data/landmarks/land-map.ts'
import { findLandmark, isContinent } from '../../data/landmarks/landmarks.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { OUTLINED } from '../../ui/readable.ts'
import { boxAround, type Box } from '../boxes.ts'
import { labelDensity } from '../label-density.ts'
import { limitNames } from '../performance-mode.ts'
import { vectorToScreen } from '../scene-space.ts'
import { fitNames } from '../sky-names.ts'
import { behindEarthFrom, pixelsPerUnit, placeToGlobe } from './globe-space.ts'
import { findNamed, MOST_NAMES, pixelsWide } from './land-names.ts'

/** A land that looks smaller than this, in pixels, has its name beside it and not on it. */
const NAME_BESIDE = 24
/** How far beside, in pixels. */
const BESIDE = 6
/** The least space between two names, in pixels. */
const GAP = 3

/** The names of Landmarks, as HTML over the canvas. `placeLandNames` fills them in. */
export function LandNameLayer({ layer }: { layer: RefObject<HTMLDivElement | null> }) {
  return (
    // Picking one out with a tap is only one of the ways to it.
    <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: MOST_NAMES }, (_, index) => (
        <div
          key={index}
          // Unlike `hidden`, this lets the browser measure it.
          style={{ visibility: 'hidden' }}
          className={`absolute top-0 left-0 w-max max-w-36 text-center text-xs leading-tight font-semibold text-white data-[large]:max-w-none data-[large]:text-base data-[large]:tracking-widest data-[large]:uppercase data-[picked]:underline data-[picked]:underline-offset-4 ${OUTLINED}`}
        />
      ))}
    </div>
  )
}

/**
 * Writes the names that there is room for, in the same frame as the globe moves. Gives back the parts
 * of the screen that they cover.
 */
export function placeLandNames(
  layer: HTMLElement,
  map: LandMap | null,
  isOn: boolean,
  camera: Camera,
  size: { width: number; height: number },
  /** Parts of the screen to keep clear. */
  taken: readonly Box[],
): Box[] {
  const elements = [...layer.children].filter((element) => element instanceof HTMLElement)
  const { altitude } = useGlobeStore.getState().look
  const pixelsPerDegree = toRadians(1) * pixelsPerUnit(altitude, size)
  const isBehindEarth = behindEarthFrom(camera.position)
  const wanted =
    map && isOn ? findNamed(map, altitude, pixelsPerDegree, useLandmarkStore.getState().picked) : []
  const shown = wanted
    .flatMap((shape) => {
      const at = placeToGlobe({ ...shape.label, heightKm: 0 })
      const point = isBehindEarth(at) ? null : vectorToScreen(at, camera, size)
      return point ? [{ shape, point }] : []
    })
    .slice(0, Math.min(limitNames(labelDensity().lands), elements.length))

  // Keep each name in the same element, so that its text and size seldom change.
  const ids = new Set(shown.map(({ shape }) => shape.id))
  const free = elements.filter(({ dataset }) => !ids.has(dataset.landmark ?? ''))
  const { picked } = useLandmarkStore.getState()
  const names = shown.flatMap((one) => {
    const { id } = one.shape
    const element = elements.find(({ dataset }) => dataset.landmark === id) ?? free.pop()
    if (!element) return []
    if (element.dataset.landmark !== id) {
      element.dataset.landmark = id
      element.textContent = findLandmark(id)?.name ?? ''
      element.toggleAttribute('data-large', isContinent(id))
    }
    element.toggleAttribute('data-picked', id === picked)
    return [{ ...one, element }]
  })
  for (const element of free) element.style.visibility = 'hidden'

  // Measure every name before moving any, or the browser would lay the page out again each time.
  const places = names.map(({ element, point: { x, y }, shape }) => {
    const across = element.offsetWidth / 2 + GAP
    const up = element.offsetHeight / 2 + GAP / 2
    const away = pixelsWide(shape, pixelsPerDegree) / 2 + BESIDE + up
    const heights =
      pixelsWide(shape, pixelsPerDegree) < NAME_BESIDE ? [away, -away] : [0, up, -up, 2 * up]
    return heights
      .map((down) => boxAround(x, y + down, across, up))
      .filter(
        // Half a name is worse than none.
        ({ left, right, top, bottom }) =>
          left >= 0 && top >= 0 && right <= size.width && bottom <= size.height,
      )
  })
  const boxes = fitNames(places, taken)
  names.forEach(({ element }, index) => {
    const box = boxes[index]
    element.style.visibility = box ? 'visible' : 'hidden'
    if (box) element.style.transform = `translate(${box.left + GAP}px, ${box.top + GAP / 2}px)`
  })
  return boxes.filter((box) => box !== null)
}
