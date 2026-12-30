import { useState } from 'react'
import { useDetailStore } from '../../store/detail-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { zoomView } from '../zoom-view.ts'
import { text } from '../../text/text.ts'
import { ON_SKY } from '../../ui/readable.ts'
import { DragArea, type Drag } from '../DragArea.tsx'
import { nameOf } from '../locate.ts'
import { SceneCanvas } from '../SceneCanvas.tsx'
import { DetailMover } from './DetailMover.tsx'
import { AircraftDetail } from './AircraftDetail.tsx'
import { DetailObjects } from './DetailObjects.tsx'
import type { DetailAssets } from './useDetailAssets.ts'

/** How far a drag across the whole height of the area turns it, in degrees. */
const DRAG_TURN = 180
const KEY_STEP = 10
/** Close up, a small turn moves things far across the screen, so turn by less. */
const LEAST_TURN = 0.2

/** The Sun, the Moon, a planet, a satellite or a plane, close up. */
export function DetailView() {
  const object = useDetailStore((state) => state.object)
  const [status, setStatus] = useState<DetailAssets['status']>('loading')
  const words = text.detail

  return (
    // With reduced motion, it fades in and does not fly.
    <main className="fade-if-still h-full bg-black">
      <h1 className="sr-only">{text.headline}</h1>
      {/* On a phone, the controls and a card would cover the middle of a taller view. */}
      <div className="h-4/5 mask-b-from-90% sm:h-full sm:mask-none">
        <DragArea
          label={text.areas.detail(nameOf(object))}
          onDrag={({ right, down, height }: Drag) =>
            turn((-right / height) * DRAG_TURN, (down / height) * DRAG_TURN)
          }
          onTurnKey={(right, up) => turn(right * KEY_STEP, up * KEY_STEP)}
          onZoom={zoomView}
          // There is only one thing here, so a tap anywhere means it.
          onPick={() => useSelectionStore.getState().select(object)}
        >
          <SceneCanvas>
            {/* The red theme's tint needs something solid behind it. */}
            <color attach="background" args={['#000000']} />
            <DetailMover />
            {object.kind === 'aircraft' ? (
              <AircraftDetail key={object.id} object={object} onStatus={setStatus} />
            ) : (
              <DetailObjects object={object} onStatus={setStatus} />
            )}
          </SceneCanvas>
          <div className="red-tint pointer-events-none absolute inset-0" />
        </DragArea>
      </div>
      <output
        className={
          status === 'ready'
            ? 'sr-only'
            : `pointer-events-none absolute top-1/5 left-1/2 w-max max-w-[min(24rem,100vw-2rem)] -translate-x-1/2 rounded-2xl px-4 py-2 text-sm ${ON_SKY}`
        }
      >
        {status === 'loading' && words.loading}
        {status === 'failed' && (object.kind === 'aircraft' ? words.noPlane : words.failed)}
      </output>
    </main>
  )
}

function turn(azimuth: number, elevation: number) {
  const { look, home, turnBy } = useDetailStore.getState()
  const amount = Math.min(1, Math.max(LEAST_TURN, look.distance / home))
  turnBy(azimuth * amount, elevation * amount)
}
