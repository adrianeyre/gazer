import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { SolarBody } from '../../astro/orbits.ts'
import { currentTime } from '../../store/clock-store.ts'
import { prefersReducedMotion } from '../../store/settings-store.ts'
import { useSolarStore, type SolarFlight } from '../../store/solar-store.ts'
import { pointSolarCamera } from './solar-camera.ts'
import { findModel } from './solar-model.ts'

const FLIGHT_MS = 1500
const SCALE_MS = 1200

/** Moves the view and changes the scale, and points the camera, before anything else is drawn. */
export function SolarMover() {
  const { invalidate, size } = useThree()

  useEffect(() => useSolarStore.subscribe(() => invalidate()), [invalidate])
  useFrame(({ camera }) => {
    if (moveSolar(prefersReducedMotion())) invalidate()
    if (camera instanceof PerspectiveCamera) {
      pointSolarCamera(camera, useSolarStore.getState().look, size)
    }
  })
  return null
}

/** Moves things on by a frame. Gives back whether they need another one soon. */
export function moveSolar(isMotionReduced: boolean): boolean {
  const { flight, scale, scaleChange, move } = useSolarStore.getState()
  if (!flight && !scaleChange) return false
  const progress = (startedAt: number, lengthMs: number) =>
    isMotionReduced ? 1 : MathUtils.smootherstep(Date.now() - startedAt, 0, lengthMs)

  if (scaleChange) {
    const done = progress(scaleChange.startedAt, SCALE_MS)
    const amount = MathUtils.lerp(scaleChange.from, scale === 'true' ? 1 : 0, done)
    move({ amount, ...(done === 1 && { scaleChange: null }) })
  }
  if (flight) {
    const done = progress(flight.startedAt, FLIGHT_MS)
    const { tilt } = flight
    const elevation = tilt && { elevation: MathUtils.lerp(tilt.from, tilt.to, done) }
    if (done === 1) {
      move({ flight: null, offset: new Vector3(), distance: flight.to, ...elevation })
    } else move({ ...flyPartWay(flight, done), ...elevation })
  }
  const { flight: stillFlying, scaleChange: stillChanging } = useSolarStore.getState()
  return stillFlying !== null || stillChanging !== null
}

/**
 * Backs away until both ends are in view, then closes in on the far one. Going straight there would
 * rush through empty space, as the way can be a million times longer than a planet is wide.
 */
export function flyPartWay({ offset, from, to }: SolarFlight, done: number) {
  const top = Math.max(from, to, offset.length())
  const wayOut = Math.log(top / from)
  const wayIn = Math.log(top / to)
  const gone = done * (wayOut + wayIn)
  if (gone < wayOut) return { distance: from * Math.exp(gone), offset }
  // With nowhere to go in or out, only slide across.
  const part = wayIn === 0 ? done : (gone - wayOut) / wayIn
  const distance = top * Math.exp(-part * wayIn)
  return { distance, offset: offset.clone().multiplyScalar((1 - part) * (distance / top)) }
}

/** Flies to a body, or back to where every orbit can be seen. */
export function goToSolar(to: SolarBody | 'everything') {
  const { focus, offset, amount, goTo } = useSolarStore.getState()
  const model = findModel(currentTime(), amount)
  goTo(
    to,
    model[focus].at
      .clone()
      .add(offset)
      .sub(model[to === 'everything' ? 'Sun' : to].at),
  )
}
