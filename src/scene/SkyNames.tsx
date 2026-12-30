import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import type { Camera, Matrix4 } from 'three'
import { toDegrees } from '../astro/angles.ts'
import { faintestVisible } from '../astro/visibility.ts'
import { areNamesOn, useLayerStore } from '../store/layer-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { OUTLINED } from '../ui/readable.ts'
import { boxAround, type Box } from './boxes.ts'
import { writeObject } from './labelled-objects.ts'
import { labelDensity } from './label-density.ts'
import { starsToScene, toScreen, vectorToScreen } from './scene-space.ts'
import { GRID_LABELS } from './sky-lines.ts'
import { fitNames, SKY_NAMES } from './sky-names.ts'
import { faintestNamed } from './star-looks.ts'
import { observerNow } from './useObserverFrame.ts'

/** How far the edge of a star's name is from the star, in pixels. */
const STAR_GAP = 7
/** The least space between two names, in pixels. */
const NAME_GAP = 3

const LOOKS = {
  constellation: 'text-xs tracking-widest text-constellation uppercase',
  star: 'text-xs text-white',
}

/** The names of stars and constellations, as HTML over the canvas. `SkyNamePlacer` shows them. */
export function SkyNameLayer({ layer }: { layer: RefObject<HTMLDivElement | null> }) {
  return (
    // The list of the sky as text is for screen readers (#95).
    <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {SKY_NAMES.map(({ kind, text, object }) => (
        <span
          key={`${kind} ${text}`}
          data-object={writeObject(object)}
          // Unlike `hidden`, this lets the browser measure it.
          style={{ visibility: 'hidden' }}
          className={`absolute top-0 left-0 whitespace-nowrap data-[dim]:opacity-85 ${OUTLINED} ${LOOKS[kind]}`}
        >
          {text}
        </span>
      ))}
    </div>
  )
}

export interface NameView {
  /** From `starsToScene`, or null when there is no place to see the sky from. */
  turn: Matrix4 | null
  camera: Camera
  size: { width: number; height: number }
  /** The height of the view, in degrees. */
  fieldOfView: number
  sunElevation: number
  isOn: Record<'star' | 'constellation', boolean>
  /** Parts of the screen to keep clear. */
  taken: readonly Box[]
}

export interface NameSize {
  width: number
  height: number
}

/** Shows the names that there is room for. This changes the page directly, like `placeBodyLabels`. */
export function placeSkyNames(
  layer: HTMLElement,
  sizes: readonly NameSize[],
  { turn, camera, size, fieldOfView, sunElevation, isOn, taken }: NameView,
) {
  const faintest = faintestNamed(fieldOfView)
  const { faintestConstellation } = labelDensity()
  const pixelsPerDegree = size.height / fieldOfView

  const points = SKY_NAMES.map(({ direction }) => {
    const inScene = turn && direction.clone().applyMatrix4(turn)
    const at = inScene && inScene.y > 0 ? vectorToScreen(inScene, camera, size) : null
    return at && inScene
      ? { ...at, aboveHorizon: toDegrees(Math.asin(Math.min(1, inScene.y))) * pixelsPerDegree }
      : null
  })
  // A name on the wrong star would be worse than none.
  const starBoxes = points.flatMap((point, index) =>
    point && SKY_NAMES[index]?.kind === 'star'
      ? [boxAround(point.x, point.y, STAR_GAP - NAME_GAP, STAR_GAP - NAME_GAP)]
      : [],
  )

  const places = SKY_NAMES.map(({ kind, magnitude }, index): Box[] => {
    const point = points[index]
    const measured = sizes[index]
    if (!point || !measured || !isOn[kind]) return []
    if (magnitude > (kind === 'star' ? faintest : faintestConstellation)) return []
    const { x, y, aboveHorizon } = point
    const across = measured.width / 2 + NAME_GAP
    const up = measured.height / 2 + NAME_GAP
    // A star's name goes to its right, or else to its left. A constellation's may move up or down.
    const beside = STAR_GAP + measured.width / 2
    const moves =
      kind === 'star'
        ? [
            { right: beside, down: 0 },
            { right: -beside, down: 0 },
          ]
        : [0, -2 * up, 2 * up].map((down) => ({ right: 0, down }))
    return (
      moves
        // Nothing hangs below the horizon.
        .filter(({ down }) => aboveHorizon > down + up)
        .map(({ right, down }) => boxAround(x + right, y + down, across, up))
        // Half a name is worse than none too.
        .filter(
          ({ left, right, top, bottom }) =>
            left >= 0 && top >= 0 && right <= size.width && bottom <= size.height,
        )
    )
  })

  const limit = faintestVisible(sunElevation)
  fitNames(places, [...taken, ...starBoxes]).forEach((box, index) => {
    const element = layer.children[index]
    if (!(element instanceof HTMLElement)) return
    element.style.visibility = box ? 'visible' : 'hidden'
    if (!box) return
    element.style.transform = `translate(${box.left + NAME_GAP}px, ${box.top + NAME_GAP}px)`
    element.toggleAttribute('data-dim', (SKY_NAMES[index]?.magnitude ?? 0) > limit)
  })
}

interface Props {
  layer: RefObject<HTMLDivElement | null>
  /** Where the Sun, Moon and planets are, and their labels, filled in earlier in each frame. */
  taken: RefObject<readonly Box[]>
}

/** Goes inside the canvas, after `SolarSystem`, so that the names move in the same frame as the sky. */
export function SkyNamePlacer({ layer, taken }: Props) {
  const invalidate = useThree((state) => state.invalidate)
  const layers = useLayerStore()
  const measured = useRef<{ for: object; sizes: NameSize[] } | null>(null)

  // This renders only when something is switched on or off.
  useEffect(() => invalidate())

  useFrame(({ camera, size }) => {
    if (!layer.current) return
    // The words never change, so measure them again only if the window does.
    if (measured.current?.for !== size) {
      const elements = [...layer.current.children]
      const sizes = elements.map((element) => ({
        width: element instanceof HTMLElement ? element.offsetWidth : 0,
        height: element instanceof HTMLElement ? element.offsetHeight : 0,
      }))
      measured.current = { for: size, sizes }
    }
    camera.updateMatrixWorld()
    const { place, time, sun } = observerNow()
    placeSkyNames(layer.current, measured.current.sizes, {
      turn: place && starsToScene(place, time),
      camera,
      size,
      fieldOfView: useLookStore.getState().fieldOfView,
      sunElevation: sun.elevation,
      isOn: areNamesOn(layers),
      taken: layers.grid ? [...taken.current, ...gridLabelBoxes(camera, size)] : taken.current,
    })
  })

  return null
}

function gridLabelBoxes(camera: Camera, size: NameView['size']): Box[] {
  return GRID_LABELS.flatMap((label) => {
    const at = toScreen(label, camera, size)
    return at ? [boxAround(at.x, at.y, 20, 10)] : []
  })
}
