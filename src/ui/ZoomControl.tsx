import { canZoomOut, zoomView } from '../scene/zoom-view.ts'
import { useSolarStore } from '../store/solar-store.ts'
import { useViewStore } from '../store/view-store.ts'
import { text } from '../text/text.ts'
import { HudBar } from './HudBar.tsx'
import { IconButton } from './IconButton.tsx'
import { MinusIcon, PlusIcon } from './icons.tsx'

const STEP = 1.5

/** Zooms any view without a wheel or two fingers, and on from one view to the next. */
export function ZoomControl() {
  const view = useViewStore((state) => state.view)
  const canGoOut = useSolarStore(({ look }) => canZoomOut(view, look.distance))
  return (
    <fieldset>
      <legend className="sr-only">{text.zoom.label}</legend>
      <HudBar className="pointer-events-auto flex-col">
        <IconButton name={text.zoom.in} onClick={() => zoomView(STEP, true)}>
          <PlusIcon />
        </IconButton>
        <IconButton
          name={text.zoom.out}
          // Unlike `disabled`, this keeps the focus on a button that was just pressed.
          aria-disabled={!canGoOut}
          className="aria-disabled:opacity-50"
          onClick={() => zoomView(1 / STEP, true)}
        >
          <MinusIcon />
        </IconButton>
      </HudBar>
    </fieldset>
  )
}
