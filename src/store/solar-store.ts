import { Vector3 } from 'three'
import { create } from 'zustand'
import { shortestTurn } from '../astro/angles.ts'
import type { SolarBody } from '../astro/orbits.ts'
import { distanceToFill, type SolarLook } from '../scene/solar/solar-camera.ts'
import { modelRadius, type ScaleAmount } from '../scene/solar/solar-model.ts'

/** Far enough to see every orbit. */
export const WHOLE_DISTANCE = 20
export const FURTHEST_DISTANCE = 60
/** From further down than this, the orbits are too thin to tell apart. In degrees. */
const LOWEST_OVERVIEW = 20
const START_ELEVATION = 35
/** How near the camera may come to the middle of a body, in its radius. It clears Saturn's rings. */
export const NEAREST = 3
/** How much of the view a body fills after going to it. */
const FILLS = 0.3

export type SolarScale = 'readable' | 'true'

/** A way from one part of the model to another. */
export interface SolarFlight {
  startedAt: number
  /** Where the view set off from, measured from where it is going. */
  offset: Vector3
  from: number
  to: number
  /** How far above the orbits it starts and ends, if that changes. In degrees. */
  tilt?: { from: number; to: number }
}

interface SolarStore {
  look: SolarLook
  /** What the view is centred on, or on its way to. */
  focus: SolarBody
  /** How far the middle of the view still is from the focus. */
  offset: Vector3
  flight: SolarFlight | null
  scale: SolarScale
  /** How far the model has changed towards the true scale. */
  amount: ScaleAmount
  scaleChange: { startedAt: number; from: ScaleAmount } | null
  /** Turns the model, in degrees. */
  turnBy: (azimuth: number, elevation: number) => void
  /** Makes everything this many times larger, or smaller if it is less than 1. */
  zoomBy: (times: number) => void
  chooseScale: (scale: SolarScale) => void
  /**
   * Goes to a body, or back to where every orbit can be seen. `away` is how far the middle of the
   * view is from it now.
   */
  goTo: (to: SolarBody | 'everything', away: Vector3) => void
  /** Shows a body from this side and this far off at once, as it was in another view. */
  startAt: (focus: SolarBody, look: SolarLook) => void
  /** For `SolarMover`, which does the moving. */
  move: (
    changes: Partial<Pick<SolarStore, 'offset' | 'flight' | 'amount' | 'scaleChange'>> & {
      distance?: number
      elevation?: number
    },
  ) => void
}

/** What the Solar System View shows. */
export const useSolarStore = create<SolarStore>()((set, get) => ({
  look: { azimuth: 0, elevation: START_ELEVATION, distance: WHOLE_DISTANCE },
  focus: 'Sun',
  offset: new Vector3(),
  flight: null,
  scale: 'readable',
  amount: 0,
  scaleChange: null,
  turnBy: (azimuth, elevation) =>
    set(({ look }) => ({
      look: {
        ...look,
        azimuth: shortestTurn(look.azimuth + azimuth),
        elevation: Math.min(90, Math.max(-90, look.elevation + elevation)),
      },
    })),
  zoomBy: (times) => {
    // On the way somewhere, the distance is not free to change.
    if (!get().flight) get().move({ distance: get().look.distance / times })
  },
  chooseScale: (scale) => {
    if (scale === get().scale) return
    set({ scale, scaleChange: { startedAt: Date.now(), from: get().amount } })
  },
  goTo: (to, away) => {
    const { look, scale } = get()
    const focus = to === 'everything' ? 'Sun' : to
    const distance =
      to === 'everything'
        ? WHOLE_DISTANCE
        : distanceToFill(modelRadius(focus, scale === 'true' ? 1 : 0), FILLS)
    set({
      focus,
      offset: away,
      flight: {
        startedAt: Date.now(),
        offset: away,
        from: look.distance,
        to: distance,
        ...(to === 'everything' &&
          look.elevation < LOWEST_OVERVIEW && {
            tilt: { from: look.elevation, to: START_ELEVATION },
          }),
      },
    })
  },
  startAt: (focus, look) => set({ focus, look, offset: new Vector3(), flight: null }),
  move: ({ distance, elevation, ...changes }) =>
    set(({ look, focus, amount, flight }) => {
      const next = { flight, amount, ...changes }
      const nearest = NEAREST * modelRadius(focus, next.amount)
      const wanted = distance ?? look.distance
      // A flight may start from something smaller than where it is going.
      const kept = next.flight ? wanted : Math.min(FURTHEST_DISTANCE, Math.max(nearest, wanted))
      const height = elevation ?? look.elevation
      const isSame = kept === look.distance && height === look.elevation
      return {
        ...changes,
        look: isSame ? look : { ...look, distance: kept, elevation: height },
      }
    }),
}))
