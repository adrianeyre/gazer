import { HAS_PLANES } from '../../data/features.ts'
import type { ReactNode } from 'react'
import { toDegrees, toRadians } from '../../astro/angles.ts'
import { useAimStore } from '../../store/aim-store.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { DragArea, TAP_WITHIN, type Drag, type OnPick, type OnPoint } from '../DragArea.tsx'
import { pixelsPerUnit } from './globe-space.ts'
import { zoomView } from '../zoom-view.ts'
import { text } from '../../text/text.ts'

/** How far an arrow key moves the view, next to the height of the area. */
const KEY_STEP = 1 / 12
/** Near the poles, a small movement is a large turn. This stops it from being too large. */
const LEAST_WIDTH = 0.2

interface Props {
  children: ReactNode
  onPick: OnPick
  onPoint?: OnPoint
}

/** Fills its parent. Turns the globe when dragged or when the arrow keys are pressed, and zooms it. */
export function GlobeArea({ children, onPick, onPoint }: Props) {
  return (
    <DragArea
      label={text.areas.globe(HAS_PLANES)}
      onDrag={drag}
      onTurnKey={(right, up, size) =>
        move(right * size.height * KEY_STEP, up * size.height * KEY_STEP, size)
      }
      onZoom={zoomView}
      onPick={onPick}
      {...(onPoint && { onPoint })}
    >
      {children}
    </DragArea>
  )
}

function drag({ right, down, total, ...size }: Drag) {
  // A tap on something else must not stop the globe from following what it follows.
  if (useGlobeStore.getState().turn && total < TAP_WITHIN) return
  // The ground moves with the pointer, so the view moves the opposite way.
  move(-right, down, size)
}

/** Moves the view over the ground by a distance on the screen, in pixels. */
function move(right: number, up: number, size: { width: number; height: number }) {
  useAimStore.getState().stop()
  const { look, turnBy, stopTurn } = useGlobeStore.getState()
  stopTurn()
  const degreesPerPixel = toDegrees(1 / pixelsPerUnit(look.altitude, size))
  const width = Math.max(LEAST_WIDTH, Math.cos(toRadians(look.latitude)))
  turnBy((right * degreesPerPixel) / width, up * degreesPerPixel)
}
