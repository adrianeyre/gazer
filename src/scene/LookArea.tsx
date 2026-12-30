import type { ReactNode } from 'react'
import { toRadians } from '../astro/angles.ts'
import { useAimStore } from '../store/aim-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { usePhoneStore } from '../store/phone-store.ts'
import { DragArea, TAP_WITHIN, type Drag, type OnPick } from './DragArea.tsx'
import { START_FIELD_OF_VIEW } from './look-direction.ts'
import { zoomView } from './zoom-view.ts'
import { text } from '../text/text.ts'

/** How far an arrow key turns the view before any zooming, in degrees. */
const KEY_STEP = 5
/** While the view follows the phone, a touch that moves less than this is an accident, in pixels. */
const TAKE_OVER_AFTER = 24
/** Near straight up, a small movement is a large turn. This stops it from being too large. */
const LEAST_WIDTH = 0.2

interface Props {
  children: ReactNode
  onPick?: OnPick
}

/**
 * Fills its parent. Turns the view when dragged or when the arrow keys are pressed, and zooms when
 * pinched or scrolled, or when plus or minus is pressed. Turning it takes over from the phone, if the
 * view was following that, or corrects the phone's compass while that is being done. It also stops
 * the view from following a Sky Object.
 */
export function LookArea({ children, onPick }: Props) {
  return (
    <DragArea
      label={text.areas.sky}
      onDrag={drag}
      onTurnKey={turnByKey}
      onZoom={zoomView}
      {...(onPick && { onPick })}
    >
      {children}
    </DragArea>
  )
}

function drag({ right, down, total, height }: Drag) {
  const { fieldOfView, turnBy } = useLookStore.getState()
  const degreesPerPixel = fieldOfView / height
  const phone = usePhoneStore.getState()
  if (phone.isCorrecting) {
    phone.correctBy(-sidewaysInSky(right, down) * degreesPerPixel)
    return
  }
  if (phone.status === 'on') {
    if (total < TAKE_OVER_AFTER) return
    phone.stop()
  }
  const { aim, stop, keepView } = useAimStore.getState()
  if (aim) {
    if (total < TAP_WITHIN) return
    stop()
  }
  if (total >= TAP_WITHIN) keepView()
  // The sky moves with the pointer, so the view turns the opposite way.
  turnBy(-right * degreesPerPixel, down * degreesPerPixel)
}

function turnByKey(right: number, up: number) {
  const { fieldOfView, turnBy } = useLookStore.getState()
  // Turn less when zoomed in, or one press would jump past everything in view.
  const step = KEY_STEP * (fieldOfView / START_FIELD_OF_VIEW)
  const phone = usePhoneStore.getState()
  if (phone.isCorrecting) {
    phone.correctBy(right * step)
    return
  }
  if (phone.status === 'on') phone.stop()
  useAimStore.getState().stop()
  useAimStore.getState().keepView()
  turnBy(right * step, up * step)
}

/** How far along the horizon a drag goes, in pixels, however the phone leans. */
function sidewaysInSky(right: number, down: number): number {
  const { direction, roll } = useLookStore.getState()
  const lean = toRadians(roll)
  // Things high in the sky move less for the same turn.
  const width = Math.max(LEAST_WIDTH, Math.cos(toRadians(direction.elevation)))
  return (right * Math.cos(lean) + down * Math.sin(lean)) / width
}
