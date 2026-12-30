import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { MathUtils, PerspectiveCamera } from 'three'
import { shortestTurn } from '../../astro/angles.ts'
import { currentTime } from '../../store/clock-store.ts'
import { useDetailStore, type DetailFlight, type DetailObject } from '../../store/detail-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { prefersReducedMotion } from '../../store/settings-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useWindowStore } from '../../store/window-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { pointSolarCamera, type SolarLook } from '../solar/solar-camera.ts'
import { findFreeArea } from '../free-area.ts'
import { observerNow } from '../useObserverFrame.ts'
import { findAircraftLook, findDetailAircraft } from './aircraft-scene.ts'
import { findDetailScene, findFirstLook } from './detail-scene.ts'

const FLIGHT_MS = 2200

/** Opens the Object Detail View and sets off towards an object. */
export function flyTo(object: DetailObject) {
  const { look, nearest } = findStart(object)
  useDetailStore.getState().approach(object, look, nearest)
  useViewStore.getState().openDetail()
}

function findStart(object: DetailObject) {
  if (object.kind === 'aircraft') {
    const isWide = window.innerWidth > window.innerHeight
    return findAircraftLook(findDetailAircraft(object.id), observerNow().sun, isWide)
  }
  const scene = findDetailScene(object, useObserverStore.getState().place, currentTime())
  return findFirstLook(object, scene)
}

/** Moves the camera, before anything else is drawn. */
export function DetailMover() {
  const { invalidate, size, gl } = useThree()

  useEffect(() => useDetailStore.subscribe(() => invalidate()), [invalidate])
  useEffect(() => {
    const redraw = () => invalidate()
    const stops = [useSelectionStore, useWindowStore].map((store) => store.subscribe(redraw))
    return () => stops.forEach((stop) => stop())
  }, [invalidate])
  useFrame(({ camera }) => {
    if (moveDetail(prefersReducedMotion())) invalidate()
    if (camera instanceof PerspectiveCamera) {
      pointSolarCamera(camera, useDetailStore.getState().look, size)
      // The object moves over to the middle of what the card leaves clear, wherever that has been put.
      const { width, height } = size
      const free = findFreeArea(gl.domElement, size)
      const right = width / 2 - (free.x + free.width / 2)
      const down = height / 2 - (free.y + free.height / 2)
      if (right !== 0 || down !== 0) {
        camera.setViewOffset(width, height, right, down, width, height)
      } else {
        camera.clearViewOffset()
      }
    }
  })
  return null
}

/** Moves the flight on by a frame. Gives back whether it needs another one soon. */
export function moveDetail(isMotionReduced: boolean): boolean {
  const { flight, move } = useDetailStore.getState()
  if (!flight) return false
  const done = isMotionReduced
    ? 1
    : MathUtils.smootherstep(Date.now() - flight.startedAt, 0, FLIGHT_MS)
  if (done === 1) {
    move({ look: flight.to, flight: null })
    return false
  }
  move({ look: approachPartWay(flight, done) })
  return true
}

/** Closes in by the same part of what is left in each moment, so that it never rushes past. */
export function approachPartWay({ from, to }: DetailFlight, done: number): SolarLook {
  return {
    azimuth: shortestTurn(from.azimuth + shortestTurn(to.azimuth - from.azimuth) * done),
    elevation: MathUtils.lerp(from.elevation, to.elevation, done),
    distance: from.distance * (to.distance / from.distance) ** done,
  }
}
