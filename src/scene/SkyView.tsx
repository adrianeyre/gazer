import { useMemo, useRef } from 'react'
import { useLayerStore } from '../store/layer-store.ts'
import { usePhoneStore } from '../store/phone-store.ts'
import { AircraftLayer } from './AircraftLayer.tsx'
import { pickAt } from './pick-at.ts'
import type { Box } from './boxes.ts'
import { ConstellationLines } from './ConstellationLines.tsx'
import { Ground } from './Ground.tsx'
import { LookArea } from './LookArea.tsx'
import { LookCamera } from './LookCamera.tsx'
import { MovingLabelLayer } from './MovingLabels.tsx'
import { PhoneSteering } from './PhoneSteering.tsx'
import { BodyLabelLayer } from './BodyLabels.tsx'
import { SatelliteLayer } from './SatelliteLayer.tsx'
import { MOST_LABELS as MOST_AIRCRAFT_LABELS } from './sky-aircraft.ts'
import { COMPASS_LABELS, GRID_LABELS, GRID_LINES, HORIZON_LINE } from './sky-lines.ts'
import { MOST_LABELS as MOST_SATELLITE_LABELS } from './sky-satellites.ts'
import { SelectionMarker, SelectionPlacer } from './SelectionMarker.tsx'
import { SkyDome } from './SkyDome.tsx'
import { SkyLabelLayer, SkyLabelPlacer } from './SkyLabels.tsx'
import { SkyLines } from './SkyLines.tsx'
import { SkyNameLayer, SkyNamePlacer } from './SkyNames.tsx'
import { SolarSystem } from './SolarSystem.tsx'
import { Stars } from './Stars.tsx'
import { ViewMover } from './ViewMover.tsx'
import { text } from '../text/text.ts'
import { SceneCanvas } from './SceneCanvas.tsx'

/** The sky as seen by the Observer, who stands at the centre of the dome. */
export function SkyView() {
  const isGridOn = useLayerStore((state) => state.grid)
  const areLinesOn = useLayerStore((state) => state.constellations && state.constellationLines)
  const labels = useMemo(
    () => (isGridOn ? [...COMPASS_LABELS, ...GRID_LABELS] : COMPASS_LABELS),
    [isGridOn],
  )
  const labelLayer = useRef<HTMLDivElement>(null)
  const bodyLabelLayer = useRef<HTMLDivElement>(null)
  const aircraftLabelLayer = useRef<HTMLDivElement>(null)
  const satelliteLabelLayer = useRef<HTMLDivElement>(null)
  const selectionMarker = useRef<HTMLDivElement>(null)
  const nameLayer = useRef<HTMLDivElement>(null)
  const taken = useRef<readonly Box[]>([])
  const addTaken = (boxes: readonly Box[]) => {
    taken.current = [...taken.current, ...boxes]
  }

  return (
    <main className="fade-if-still h-full">
      <h1 className="sr-only">{text.headline}</h1>
      <p className="sr-only">{text.tagline}</p>
      <LookArea onPick={pickAt}>
        {/* Draws only when something changes. `useObserverFrame` keeps up with the clock. */}
        <SceneCanvas camera={{ position: [0, 0, 0] }}>
          <PhoneSteering />
          <ViewMover />
          <LookCamera />
          <SkyDome />
          <Ground />
          {areLinesOn && <ConstellationLines />}
          <Stars />
          <SolarSystem
            labels={bodyLabelLayer}
            onPlace={(boxes) => {
              taken.current = boxes
            }}
          />
          <SatelliteLayer labels={satelliteLabelLayer} taken={taken} onPlace={addTaken} />
          <AircraftLayer labels={aircraftLabelLayer} taken={taken} onPlace={addTaken} />
          <SkyNamePlacer layer={nameLayer} taken={taken} />
          <SkyLines points={HORIZON_LINE} opacity={0.6} />
          {isGridOn && <SkyLines points={GRID_LINES} opacity={0.35} />}
          <SkyLabelPlacer labels={labels} layer={labelLayer} />
          <SelectionPlacer marker={selectionMarker} />
        </SceneCanvas>
        <div className="red-tint pointer-events-none absolute inset-0" />
        <SelectionMarker marker={selectionMarker} />
        <PhoneRing />
        <SkyNameLayer layer={nameLayer} />
        <SkyLabelLayer labels={labels} layer={labelLayer} />
        <MovingLabelLayer layer={aircraftLabelLayer} most={MOST_AIRCRAFT_LABELS} />
        <MovingLabelLayer layer={satelliteLabelLayer} most={MOST_SATELLITE_LABELS} />
        <BodyLabelLayer layer={bodyLabelLayer} />
      </LookArea>
    </main>
  )
}

/** Marks where the back of the phone points, the middle of the view, while its compass is corrected. */
function PhoneRing() {
  const isCorrecting = usePhoneStore((state) => state.isCorrecting)
  return (
    isCorrecting && (
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 size-16 -translate-1/2 rounded-full border-2 border-white outline-2 outline-night"
      />
    )
  )
}
