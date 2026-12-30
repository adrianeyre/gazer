import { create } from 'zustand'
import { shortestTurn } from '../astro/angles.ts'
import type { SkyObject } from '../scene/sky-object.ts'
import type { SolarLook } from '../scene/solar/solar-camera.ts'
import { ISS_CATALOGUE_NUMBER } from '../data/satellites/satellite.ts'

/** What can be flown to: the Sun, the Moon, a planet, any satellite or any plane. */
export type DetailObject = Extract<SkyObject, { kind: 'body' | 'earth' | 'satellite' | 'aircraft' }>

export const ISS = { kind: 'satellite', catalogueNumber: ISS_CATALOGUE_NUMBER } as const

export function toDetailObject(object: SkyObject): DetailObject | null {
  return object.kind === 'star' || object.kind === 'constellation' ? null : object
}

/** A way in from far off. */
export interface DetailFlight {
  startedAt: number
  from: SolarLook
  to: SolarLook
}

interface DetailStore {
  object: DetailObject
  look: SolarLook
  /** How far the camera is once it has arrived. */
  home: number
  nearest: number
  flight: DetailFlight | null
  /** Starts far off, on the way to `to`. */
  approach: (object: DetailObject, to: SolarLook, nearest: number) => void
  turnBy: (azimuth: number, elevation: number) => void
  /** Makes it this many times larger, or smaller if it is less than 1. */
  zoomBy: (times: number) => void
  /** For `DetailMover`, which does the moving. */
  move: (changes: { look: SolarLook; flight?: null }) => void
}

/** Far enough that it is only a dot, in its own radius. */
const FAR_OFF = 160
/** The camera swings round by this much on the way, so that the stars go past. */
const SWING = 50
/** How far it can be zoomed out, next to where the camera arrives. */
export const FURTHEST = 3

/** What the Object Detail View shows. */
export const useDetailStore = create<DetailStore>()((set, get) => ({
  object: { kind: 'body', name: 'Moon' },
  look: { azimuth: 0, elevation: 0, distance: 5 },
  home: 5,
  nearest: 1.5,
  flight: null,
  approach: (object, to, nearest) => {
    const from = { ...to, azimuth: shortestTurn(to.azimuth - SWING), distance: FAR_OFF }
    const flight = { startedAt: Date.now(), from, to }
    set({ object, look: from, home: to.distance, nearest, flight })
  },
  turnBy: (azimuth, elevation) => {
    // On the way in, the camera is not free to turn.
    if (get().flight) return
    set(({ look }) => ({
      look: {
        ...look,
        azimuth: shortestTurn(look.azimuth + azimuth),
        elevation: Math.min(90, Math.max(-90, look.elevation + elevation)),
      },
    }))
  },
  zoomBy: (times) => {
    if (get().flight) return
    set(({ look, home, nearest }) => ({
      look: {
        ...look,
        distance: Math.min(home * FURTHEST, Math.max(nearest, look.distance / times)),
      },
    }))
  },
  move: (changes) => set(changes),
}))
