import { create } from 'zustand'
import { shortestTurn } from '../astro/angles.ts'
import type { Position } from '../astro/place.ts'
import type { GlobeLook, Shift } from '../scene/globe/globe-space.ts'
import { useAimStore } from './aim-store.ts'

/** Far enough to see the whole Earth with some space around it. */
export const START_ALTITUDE = 2.4
/** The area that planes are shown in then just fits. */
export const LOWEST_ALTITUDE = 0.1
/** The Sun, the Moon and the planets round the Earth then fit. */
export const HIGHEST_ALTITUDE = 90

/** What to centre on, and how far above the surface to be: at least that far, or exactly. */
export type GlobeTarget = Position & {
  altitude?: number
  isExact?: boolean
  shift?: Shift | undefined
}

/** Where the globe is turning itself, and where and when it set off. */
export interface GlobeTurn {
  from: GlobeLook
  startedAt: number
  /** `followed` is wherever the followed Sky Object is by then. */
  to: GlobeTarget | 'followed'
}

/** How much of the shift of the Earth is left after each movement by hand. */
const KEEPS_SHIFT = 0.96

interface GlobeStore {
  look: GlobeLook
  turn: GlobeTurn | null
  /** Moves the view over the ground, in degrees. */
  turnBy: (east: number, north: number) => void
  /** Makes everything this many times larger, or smaller if it is less than 1. */
  zoomBy: (times: number) => void
  lookAt: (look: Partial<GlobeLook>) => void
  /** Turns to a place, and then leaves the view there. */
  turnTo: (to: GlobeTarget | 'followed') => void
  stopTurn: () => void
}

/** What the Globe View shows. `GlobeMover` does the turning. */
export const useGlobeStore = create<GlobeStore>()((set, get) => ({
  look: { latitude: 20, longitude: 0, altitude: START_ALTITUDE },
  turn: null,
  turnBy: (east, north) =>
    set(({ look }) => ({
      look: {
        ...look,
        // Back to the middle, little by little.
        ...(look.shift && {
          shift: { right: look.shift.right * KEEPS_SHIFT, up: look.shift.up * KEEPS_SHIFT },
        }),
        latitude: Math.min(90, Math.max(-90, look.latitude + north)),
        longitude: shortestTurn(look.longitude + east),
      },
    })),
  zoomBy: (times) => {
    const { turn, stopTurn } = get()
    // Someone zooming by hand must win.
    if (turn && turn.to !== 'followed' && turn.to.isExact) stopTurn()
    set(({ look }) => ({ look: { ...look, altitude: withinLimits(look.altitude / times) } }))
  },
  lookAt: (look) => set((state) => ({ look: { ...state.look, ...look } })),
  turnTo: (to) => {
    if (to !== 'followed') useAimStore.getState().stop()
    set({ turn: { to, from: get().look, startedAt: Date.now() } })
  },
  stopTurn: () => {
    if (get().turn) set({ turn: null })
  },
}))

const withinLimits = (altitude: number) =>
  Math.min(HIGHEST_ALTITUDE, Math.max(LOWEST_ALTITUDE, altitude))

// Following starts and stops on the card, whichever view is open.
useAimStore.subscribe(({ aim }, before) => {
  if (aim === before.aim) return
  const { turn, turnTo, stopTurn } = useGlobeStore.getState()
  if (aim?.kind === 'follow') turnTo('followed')
  else if (turn?.to === 'followed') stopTurn()
})
