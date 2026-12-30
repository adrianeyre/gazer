import { useThree } from '@react-three/fiber'
import { useEffect, type RefObject } from 'react'
import { isOverhead } from '../astro/visibility.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { locate } from './locate.ts'
import { toScreen } from './scene-space.ts'
import { useObserverFrame } from './useObserverFrame.ts'

interface Props {
  marker: RefObject<HTMLDivElement | null>
}

/** A ring around the Sky Object whose card is open, as HTML over the canvas. */
export function SelectionMarker({ marker }: Props) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        ref={marker}
        hidden
        className="absolute -top-7 -left-7 size-14 rounded-full border-2 border-dashed border-white outline-1 outline-night"
      />
    </div>
  )
}

/** Goes inside the canvas, so that the ring moves in the same frame as the sky. */
export function SelectionPlacer({ marker }: Props) {
  const invalidate = useThree((state) => state.invalidate)
  const { camera, size } = useThree()

  useEffect(() => useSelectionStore.subscribe(() => invalidate()), [invalidate])

  useObserverFrame(({ place, time }) => {
    if (!marker.current) return
    const { selected } = useSelectionStore.getState()
    const position = selected && place && locate(selected, place, time)
    camera.updateMatrixWorld()
    const at = position && isOverhead(position) ? toScreen(position, camera, size) : null
    placeRing(marker.current, at)
  })

  return null
}

/** This changes the page directly, like `placeBodyLabels`. */
function placeRing(ring: HTMLElement, at: { x: number; y: number } | null) {
  ring.hidden = at === null
  if (at) ring.style.transform = `translate(${at.x}px, ${at.y}px)`
}
