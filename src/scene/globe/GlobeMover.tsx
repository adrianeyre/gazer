import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { MathUtils, PerspectiveCamera, type Vector3 } from 'three'
import { useAimStore } from '../../store/aim-store.ts'
import { useGlobeStore, type GlobeTurn } from '../../store/globe-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { prefersReducedMotion } from '../../store/settings-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { nameOf } from '../locate.ts'
import { partWay } from '../look-direction.ts'
import { observerNow } from '../useObserverFrame.ts'
import { explainLoss } from '../ViewMover.tsx'
import { locateOnGlobe } from './globe-objects.ts'
import { lookFor, placeToGlobe, pointGlobeCamera, type GlobeLook } from './globe-space.ts'
import { text } from '../../text/text.ts'

/** How long the globe takes to turn to something. */
const TURN_MS = 900

/** Turns the globe to what was asked for, and points the camera, before anything else is drawn. */
export function GlobeMover() {
  const { invalidate, size } = useThree()

  useEffect(() => {
    openGlobe()
    const stops = [
      useGlobeStore.subscribe(() => invalidate()),
      useObserverStore.subscribe(({ place }, before) => {
        if (place && place !== before.place) {
          useGlobeStore.getState().turnTo(lookFor(placeToGlobe(place)))
        }
      }),
    ]
    return () => stops.forEach((stop) => stop())
  }, [invalidate])

  useFrame(({ camera }) => {
    if (moveGlobe(prefersReducedMotion())) invalidate()
    if (camera instanceof PerspectiveCamera) {
      pointGlobeCamera(camera, useGlobeStore.getState().look, size)
    }
  })
  return null
}

/** Centres the globe on what is picked out, if that is on it, or else on the Observer. */
export function openGlobe() {
  // Coming back from a closer look must find it as it was.
  if (useViewStore.getState().isBack) return
  const { place, time } = observerNow()
  if (!place) return
  const { selected } = useSelectionStore.getState()
  const at = selected && locateOnGlobe(selected, place, time)
  const { look, lookAt } = useGlobeStore.getState()
  lookAt({ shift: undefined })
  lookAt(at ? lookOver(at, look) : lookFor(placeToGlobe(place)))
}

/** Moves the globe on by a frame. Gives back whether it needs another one soon. */
export function moveGlobe(isMotionReduced: boolean): boolean {
  const { turn, look, lookAt, stopTurn } = useGlobeStore.getState()
  if (!turn) return false
  const to = findTarget(turn)
  if (typeof to === 'string') {
    useAimStore.getState().lose(to)
    return false
  }
  if (!to) return false

  const amount = isMotionReduced
    ? 1
    : MathUtils.smootherstep(Date.now() - turn.startedAt, 0, TURN_MS)
  const next: GlobeLook = {
    ...turnPartWay(turn.from, to, amount),
    shift: {
      right: MathUtils.lerp(turn.from.shift?.right ?? 0, to.shift?.right ?? 0, amount),
      up: MathUtils.lerp(turn.from.shift?.up ?? 0, to.shift?.up ?? 0, amount),
    },
    altitude:
      turn.to !== 'followed' && turn.to.isExact
        ? // Even steps look even when each makes the view so many times larger.
          turn.from.altitude * (to.altitude / turn.from.altitude) ** amount
        : // Zooming still works on the way, but not to below what is followed.
          Math.max(look.altitude, MathUtils.lerp(turn.from.altitude, to.altitude, amount)),
  }
  const isMoved =
    next.latitude !== look.latitude ||
    next.longitude !== look.longitude ||
    next.altitude !== look.altitude ||
    next.shift?.right !== (look.shift?.right ?? 0) ||
    next.shift?.up !== (look.shift?.up ?? 0)
  // Each change asks for another frame, so one that changes nothing must not be made.
  if (isMoved) lookAt(next)
  if (turn.to !== 'followed' && amount === 1) stopTurn()
  return amount < 1
}

function turnPartWay(from: GlobeLook, to: GlobeLook, amount: number) {
  const { azimuth, elevation } = partWay(
    { azimuth: from.longitude, elevation: from.latitude },
    { azimuth: to.longitude, elevation: to.latitude },
    amount,
  )
  return { latitude: elevation, longitude: azimuth }
}

/** Where to turn to, or in words why that is lost, or null if it is not known yet. */
function findTarget({ to }: GlobeTurn): GlobeLook | string | null {
  if (to !== 'followed') return { altitude: 0, ...to }
  const { selected } = useSelectionStore.getState()
  const { place, time } = observerNow()
  if (!selected || !place) return text.following.stopped
  const at = locateOnGlobe(selected, place, time)
  return at ? lookOver(at, { altitude: 0 }) : explainLoss(selected, nameOf(selected), time)
}

/** Looks straight down at a point, from high enough that it is not behind the camera. */
export function lookOver(at: Vector3, { altitude }: Pick<GlobeLook, 'altitude'>): GlobeLook {
  const height = at.length() - 1
  return { ...lookFor(at), altitude: Math.max(altitude, height * 1.5 + 0.02) }
}
