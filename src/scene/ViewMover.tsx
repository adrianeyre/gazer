import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { MathUtils } from 'three'
import type { SkyDirection } from '../astro/sky-position.ts'
import { isOverhead } from '../astro/visibility.ts'
import { isUsableAt } from '../data/satellites/data-age.ts'
import { useAimStore, type Aim } from '../store/aim-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { useSatelliteStore } from '../store/satellite-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { prefersReducedMotion } from '../store/settings-store.ts'
import { findFreeArea, type Rect } from './free-area.ts'
import { frameConstellation } from './frame-stars.ts'
import { locate, nameOf } from './locate.ts'
import { partWay } from './look-direction.ts'
import type { SkyObject } from './sky-object.ts'
import { observerNow } from './useObserverFrame.ts'
import { text } from '../text/text.ts'

/** How long the view takes to turn to something. */
const TURN_MS = 700
/** Zooming in on a constellation goes further, so it takes longer. */
const FILL_MS = 1100

/** Turns the view to what was searched for, and keeps up with what is followed. Goes before `LookCamera`. */
export function ViewMover() {
  const { invalidate, size, gl } = useThree()

  useEffect(() => useAimStore.subscribe(() => invalidate()), [invalidate])
  useFrame(() => {
    if (moveView(prefersReducedMotion(), { size, free: findFreeArea(gl.domElement, size) }))
      invalidate()
  })
  return null
}

/** Moves the view on by a frame. Gives back whether it needs another one soon. */
export function moveView(isMotionReduced: boolean, view?: View): boolean {
  const { aim, stop, lose } = useAimStore.getState()
  if (!aim) return false
  const to = findTarget(aim, view)
  if (typeof to === 'string') {
    lose(to)
    return false
  }
  if (!to) return false

  const amount = isMotionReduced ? 1 : turnedBy(aim)
  const { direction, fieldOfView, pointAt, widenTo } = useLookStore.getState()
  const next = partWay(aim.from, to, amount)
  // Each change asks for another frame, so a followed object that stands still must not make one.
  if (next.azimuth !== direction.azimuth || next.elevation !== direction.elevation) pointAt(next)
  if (to.fieldOfView !== undefined) {
    // By the same part in each moment, so that it does not seem to rush at the end.
    const wide = aim.from.fieldOfView * (to.fieldOfView / aim.from.fieldOfView) ** amount
    if (wide !== fieldOfView) widenTo(wide)
  }
  if (aim.kind !== 'follow' && amount === 1) stop()
  return amount < 1
}

function turnedBy(aim: Aim) {
  const isZooming = aim.kind === 'fill' || (aim.kind === 'turn' && aim.to.fieldOfView !== undefined)
  return MathUtils.smootherstep(Date.now() - aim.startedAt, 0, isZooming ? FILL_MS : TURN_MS)
}

interface View {
  size: { width: number; height: number }
  /** The part of it that the card leaves clear. */
  free: Rect
}

type Target = SkyDirection & { fieldOfView?: number }

function findTarget(aim: Aim, view: View | undefined): Target | string | null {
  if (aim.kind === 'turn') return aim.to
  if (aim.kind === 'follow') return findFollowed()
  const { place, time } = observerNow()
  // The card opens on the way there, so where it leaves room is found again for each frame.
  if (!place || !view) return null
  return frameConstellation(aim.constellation, place, time, view.size, view.free)
}

/** Where the followed object is, or in words why it is lost, or null if that is not known yet. */
function findFollowed() {
  const { selected } = useSelectionStore.getState()
  const { place, time } = observerNow()
  if (!selected || !place) return text.following.stopped
  const position = locate(selected, place, time)
  if (position && isOverhead(position)) return position
  const name = nameOf(selected)
  if (position) return text.following.set(name)
  return explainLoss(selected, name, time)
}

/** Why there is no telling where a Sky Object is, or null if that will be known in a moment. */
export function explainLoss(selected: SkyObject, name: string, time: Date): string | null {
  // The worker may still be finding where the satellites are, after the clock jumps.
  if (selected.kind === 'satellite') {
    const satellite = useSatelliteStore.getState().satellites.get(selected.catalogueNumber)
    if (satellite && isUsableAt(satellite.fetchedAt, time.getTime())) return null
  }
  const isLive = useClockStore.getState().clock.mode === 'live'
  if (selected.kind === 'aircraft' && !isLive) {
    return text.following.planesAreLive(name)
  }
  return text.following.lost(name)
}
