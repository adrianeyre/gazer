import type { ReactNode } from 'react'
import { useSolarStore } from '../../store/solar-store.ts'
import { DragArea, type Drag, type OnPick } from '../DragArea.tsx'
import { zoomView } from '../zoom-view.ts'
import { text } from '../../text/text.ts'

/** How far a drag across the whole height of the area turns the model, in degrees. */
const DRAG_TURN = 180
const KEY_STEP = 10

/** Fills its parent. Turns the model when dragged or when the arrow keys are pressed, and zooms it. */
export function SolarArea({ children, onPick }: { children: ReactNode; onPick: OnPick }) {
  const turnBy = useSolarStore((state) => state.turnBy)

  return (
    <DragArea
      label={text.areas.solar}
      // The model moves with the pointer, so the camera goes the opposite way.
      onDrag={({ right, down, height }: Drag) =>
        turnBy((-right / height) * DRAG_TURN, (down / height) * DRAG_TURN)
      }
      onTurnKey={(right, up) => turnBy(right * KEY_STEP, up * KEY_STEP)}
      onZoom={zoomView}
      onPick={onPick}
    >
      {children}
    </DragArea>
  )
}
