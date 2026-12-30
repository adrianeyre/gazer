import { useRef } from 'react'
import { PerspectiveCamera } from 'three'
import { currentTime } from '../../store/clock-store.ts'
import { openObject } from '../open-object.ts'
import { useSolarStore } from '../../store/solar-store.ts'
import type { OnPick } from '../DragArea.tsx'
import { findNamed } from '../labelled-objects.ts'
import { nearest } from '../pick.ts'
import { findNearInSolar, measureBodies, pointSolarCamera, seeBodies } from './solar-camera.ts'
import { findModel } from './solar-model.ts'
import { SolarArea } from './SolarArea.tsx'
import { SolarLabelLayer } from './SolarLabels.tsx'
import { SolarMover } from './SolarMover.tsx'
import { SolarObjects } from './SolarObjects.tsx'
import { text } from '../../text/text.ts'
import { SceneCanvas } from '../SceneCanvas.tsx'

/** The Sun, the Moon and the planets on their orbits. It needs no place. */
export function SolarView() {
  const labels = useRef<HTMLDivElement>(null)

  return (
    <main className="fade-if-still h-full bg-black">
      <h1 className="sr-only">{text.headline}</h1>
      {/* On a phone, the controls and a card would cover the middle of a taller view. */}
      <div className="h-4/5 sm:h-full">
        <SolarArea onPick={pickInSolar}>
          {/* Draws only when something changes, like the Sky View. */}
          <SceneCanvas>
            {/* The red theme's tint needs something solid behind it. */}
            <color attach="background" args={['#000000']} />
            <SolarMover />
            <SolarObjects labels={labels} />
          </SceneCanvas>
          <div className="red-tint pointer-events-none absolute inset-0" />
          <SolarLabelLayer layer={labels} />
        </SolarArea>
      </div>
    </main>
  )
}

/** Opens the card of the body nearest to a tap, if any is within reach. */
export const pickInSolar: OnPick = (area, tap, reach) => {
  const { look, focus, offset, amount } = useSolarStore.getState()
  const size = { width: area.clientWidth, height: area.clientHeight }
  const camera = new PerspectiveCamera()
  pointSolarCamera(camera, look, size)
  const model = findModel(currentTime(), amount)
  const middle = model[focus].at.clone().add(offset)
  const seen = seeBodies(measureBodies(model, middle, amount, camera, size), camera, size)
  const object = nearest([...findNearInSolar(tap, seen, reach), ...findNamed(area, tap)])
  if (object) openObject(object)
}
