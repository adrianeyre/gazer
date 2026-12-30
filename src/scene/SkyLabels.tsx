import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, type RefObject } from 'react'
import { ON_SKY } from '../ui/readable.ts'
import { toScreen } from './scene-space.ts'
import type { SkyLabel } from './sky-lines.ts'

interface Props {
  labels: readonly SkyLabel[]
  layer: RefObject<HTMLDivElement | null>
}

/** Text on the sky, as ordinary HTML over the canvas. `SkyLabelPlacer` puts each one in place. */
export function SkyLabelLayer({ labels, layer }: Props) {
  return (
    // The heading in the HUD tells a screen reader which way the view points.
    <div ref={layer} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {labels.map(({ text, azimuth, elevation }) => (
        <span
          key={`${azimuth},${elevation}`}
          hidden
          // On the horizon, a label hangs below the line so that it covers nothing in the sky.
          className={`absolute top-0 left-0 -translate-x-1/2 rounded px-1.5 text-sm ${ON_SKY} ${elevation === 0 ? 'translate-y-1.5 font-semibold' : '-translate-y-1/2'}`}
        >
          {text}
        </span>
      ))}
    </div>
  )
}

/** Goes inside the canvas, so that the labels move in the same frame as the sky. */
export function SkyLabelPlacer({ labels, layer }: Props) {
  const invalidate = useThree((state) => state.invalidate)
  // This renders only when the labels change, and new ones start hidden.
  useEffect(() => invalidate())

  useFrame(({ camera, size }) => {
    camera.updateMatrixWorld()
    labels.forEach((label, index) => {
      const element = layer.current?.children[index]
      if (!(element instanceof HTMLElement)) return
      const place = toScreen(label, camera, size)
      element.hidden = place === null
      if (place) element.style.transform = `translate(${place.x}px, ${place.y}px)`
    })
  })

  return null
}
