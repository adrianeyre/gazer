import { useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import type { Points } from 'three'
import { useAircraftStore } from '../store/aircraft-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useLayerStore } from '../store/layer-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { AircraftMarks, placeAircraftMarks } from './AircraftMarks.tsx'
import type { Box } from './boxes.ts'
import { placeMovingLabels } from './MovingLabels.tsx'
import { AIRCRAFT_DISTANCE, toScene, vectorToScreen } from './scene-space.ts'
import {
  findAircraft,
  findLabelled,
  findOutline,
  nameAircraft,
  outlinePixels,
  toSkyObject,
} from './sky-aircraft.ts'
import { useObserverFrame } from './useObserverFrame.ts'

interface Props {
  labels: RefObject<HTMLDivElement | null>
  /** The parts of the screen that are covered already, filled in earlier in each frame. */
  taken: RefObject<readonly Box[]>
  /** Told in each frame which parts of the screen the labels cover. */
  onPlace: (boxes: readonly Box[]) => void
}

/** Aircraft, all in one draw call, with labels for those nearby. They show only when the clock is Live. */
export function AircraftLayer({ labels, taken, onPlace }: Props) {
  const { camera, size, viewport, invalidate } = useThree()
  const points = useRef<Points>(null)

  useEffect(() => {
    const redraw = () => invalidate()
    const stops = [useAircraftStore, useSelectionStore, useLayerStore].map((store) =>
      store.subscribe(redraw),
    )
    return () => stops.forEach((stop) => stop())
  }, [invalidate])

  useObserverFrame(({ place, time }) => {
    if (!points.current) return
    const isShown =
      useClockStore.getState().clock.mode === 'live' && useLayerStore.getState().aircraft
    const { tracks } = useAircraftStore.getState()
    const found = place && isShown ? findAircraft(tracks, place, time.getTime()) : []
    const degreesPerPixel = useLookStore.getState().fieldOfView / size.height
    const drawn = found.map((one) => {
      const outline = findOutline(one)
      const pixels = outlinePixels(outline, one.position.distanceKm, degreesPerPixel)
      const at = toScene(one.position, AIRCRAFT_DISTANCE)
      const front = one.ahead ? toScene(one.ahead, AIRCRAFT_DISTANCE) : at
      return { ...one, outline, pixels, at, front }
    })

    placeAircraftMarks(points.current, drawn, { size, viewport })

    camera.updateMatrixWorld()
    if (labels.current) {
      const { selected } = useSelectionStore.getState()
      const selectedId = selected?.kind === 'aircraft' ? selected.id : null
      const halfSize = new Map(drawn.map(({ aircraft, pixels }) => [aircraft.id, pixels / 2]))
      const wanted = useLayerStore.getState().labels ? findLabelled(drawn, selectedId) : []
      const labelled = wanted.map(({ aircraft, at, opacity }) => ({
        object: toSkyObject(aircraft),
        name: nameAircraft(aircraft),
        at,
        opacity,
        clearance: halfSize.get(aircraft.id) ?? 0,
      }))
      onPlace(placeMovingLabels(labels.current, labelled, camera, size, taken.current))
    }

    // They move in every frame, but one that is out of view need not be drawn until the clock ticks.
    if (drawn.some(({ at }) => vectorToScreen(at, camera, size))) invalidate()
  })

  return <AircraftMarks points={points} />
}
