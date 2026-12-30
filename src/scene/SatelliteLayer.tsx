import { useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import type { Points } from 'three'
import { useClockStore } from '../store/clock-store.ts'
import { useSatelliteStore } from '../store/satellite-store.ts'
import { isSatelliteShown, useLayerStore } from '../store/layer-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import type { Box } from './boxes.ts'
import { placeMovingLabels } from './MovingLabels.tsx'
import { limitSatellites } from './performance-mode.ts'
import { SatelliteMarks, startSatelliteMarks } from './SatelliteMarks.tsx'
import { SATELLITES_DISTANCE, toScene, vectorToScreen } from './scene-space.ts'
import { findLabelled, findSkySatellites, markOf } from './sky-satellites.ts'
import { useObserverFrame } from './useObserverFrame.ts'
import { text } from '../text/text.ts'

interface Props {
  labels: RefObject<HTMLDivElement | null>
  /** The parts of the screen that are covered already, filled in earlier in each frame. */
  taken: RefObject<readonly Box[]>
  /** Told in each frame which parts of the screen the labels cover. */
  onPlace: (boxes: readonly Box[]) => void
}

/** Satellites, all in one draw call, with labels for the space stations and the selected one. */
export function SatelliteLayer({ labels, taken, onPlace }: Props) {
  const { camera, size, viewport, invalidate } = useThree()
  const points = useRef<Points>(null)

  useEffect(() => {
    const redraw = () => invalidate()
    const stops = [useSatelliteStore, useSelectionStore, useLayerStore].map((store) =>
      store.subscribe(redraw),
    )
    return () => stops.forEach((stop) => stop())
  }, [invalidate])

  useObserverFrame(({ place, time, sun }) => {
    if (!points.current) return
    const layers = useLayerStore.getState()
    const { selected } = useSelectionStore.getState()
    const selectedNumber = selected?.kind === 'satellite' ? selected.catalogueNumber : null
    const isDrawn = limitSatellites(selectedNumber)
    const found = (place && layers.satellites ? findSkySatellites(place, time, sun) : [])
      .filter(({ satellite }) => isSatelliteShown(satellite, layers) && isDrawn(satellite))
      .map((one) => ({ ...one, at: toScene(one.position, SATELLITES_DISTANCE) }))
    const marks = startSatelliteMarks(points.current, { viewport })
    for (const { satellite, at, visibility } of found) {
      marks.add(at, markOf(satellite), !visibility.isVisible)
    }
    marks.finish()

    camera.updateMatrixWorld()
    if (labels.current) {
      const wanted = layers.labels ? findLabelled(found, selectedNumber) : []
      const labelled = wanted.map(({ satellite, at, visibility }) => ({
        object: { kind: 'satellite' as const, catalogueNumber: satellite.catalogueNumber },
        name: satellite.name,
        detail: visibility.isVisible ? '' : text.notVisible[visibility.reason],
        at,
        opacity: 1,
        clearance: markOf(satellite).pixels / 2,
      }))
      onPlace(placeMovingLabels(labels.current, labelled, camera, size, taken.current))
    }

    // They move in every frame, but one that is out of view need not be drawn until the clock ticks.
    const { clock } = useClockStore.getState()
    const isMoving = clock.mode === 'live' || clock.speed !== 0
    if (isMoving && found.some(({ at }) => vectorToScreen(at, camera, size))) invalidate()
  })

  return <SatelliteMarks points={points} />
}
