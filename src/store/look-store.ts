import { create } from 'zustand'
import { START_FIELD_OF_VIEW, turn, zoom, type LookDirection } from '../scene/look-direction.ts'
import type { LookView } from '../scene/phone-direction.ts'

interface LookStore extends LookView {
  direction: LookDirection
  /** The height of the view, in degrees of sky. */
  fieldOfView: number
  turnBy: (azimuthChange: number, elevationChange: number) => void
  /** Makes everything this many times larger, or smaller if it is less than 1. */
  zoomBy: (times: number) => void
  /** Points the view, leaving the horizon as it is. */
  pointAt: (direction: LookDirection) => void
  /** Shows this much of the sky, in degrees from the bottom of the view to the top. */
  widenTo: (fieldOfView: number) => void
  /** Shows what the phone points at. */
  follow: (view: LookView) => void
  /** Makes the horizon level again. */
  level: () => void
}

export const useLookStore = create<LookStore>()((set) => ({
  direction: { azimuth: 0, elevation: 20 },
  /** Only a phone can lean the view. */
  roll: 0,
  fieldOfView: START_FIELD_OF_VIEW,
  turnBy: (azimuthChange, elevationChange) =>
    set(({ direction }) => ({ direction: turn(direction, azimuthChange, elevationChange) })),
  zoomBy: (times) => set(({ fieldOfView }) => ({ fieldOfView: zoom(fieldOfView, times) })),
  pointAt: (direction) => set({ direction }),
  widenTo: (fieldOfView) => set({ fieldOfView: zoom(fieldOfView, 1) }),
  follow: ({ direction, roll }) => set({ direction, roll }),
  level: () => set({ roll: 0 }),
}))
