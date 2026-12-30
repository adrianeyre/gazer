import { eciToGeodetic } from 'satellite.js'
import type { Place } from '../../astro/place.ts'
import {
  earthFixedFrom,
  toSkyPosition,
  type EastNorthUp,
  type SkyPosition,
} from '../../astro/sky-position.ts'
import type { SightAnswer, SightRequest } from './messages.ts'
import { createSatelliteTracker } from './satellite-tracker.ts'
import type { SatelliteInfo } from './satellite.ts'
import type { SightingReader } from './sightings.ts'

/** Where one satellite is at one moment, and more about it then. */
export interface Sighting {
  position: SkyPosition
  /** Above sea level. */
  heightKm: number
  /** How it moves past the Observer, in kilometres a second. */
  motion: EastNorthUp
  /** Along its orbit, in kilometres a second. */
  speedKmS: number
  /** False in the Earth's shadow. */
  isSunlit: boolean
}

/** `offset` is in kilometres from the Observer. */
export type VisitSatellite = (
  satellite: SatelliteInfo,
  offset: EastNorthUp,
  isSunlit: boolean,
) => void

/**
 * Knows where every loaded satellite is. The worker finds them one slice at a time, so each slice has
 * a tracker of its own. `ask` sends a request to the worker.
 */
export function createFleet(
  slices: readonly (readonly SatelliteInfo[])[],
  ask: (request: SightRequest) => void,
) {
  const trackers = slices.map((_, slice) =>
    createSatelliteTracker((request) => ask({ ...request, slice })),
  )
  const satellites = new Map<number, SatelliteInfo>()
  const rows = new Map<number, { slice: number; index: number }>()
  for (const [slice, members] of slices.entries()) {
    for (const [index, satellite] of members.entries()) {
      satellites.set(satellite.catalogueNumber, satellite)
      rows.set(satellite.catalogueNumber, { slice, index })
    }
  }

  return {
    /** By catalogue number. */
    satellites: satellites as ReadonlyMap<number, SatelliteInfo>,

    /** Takes an answer. Returns false if it came too late to be of use. */
    receive: (answer: SightAnswer) => trackers[answer.slice]?.receive(answer) ?? false,

    /**
     * Visits every satellite whose place is known, Overhead or not, for a clock running at `speed`.
     * The most important come last, as `toSlices` puts them in order.
     */
    visit(place: Place, time: number, speed: number, visit: VisitSatellite) {
      // The first slice matters most, so ask about it before the others.
      const readers = trackers.map(({ find }) => find(place, time, speed))
      for (let slice = slices.length - 1; slice >= 0; slice -= 1) {
        const reader = readers[slice]
        const members = slices[slice]
        if (!reader || !members) continue
        for (const [index, satellite] of members.entries()) {
          const offset = reader.offset(index)
          if (offset) visit(satellite, offset, reader.isSunlit(index))
        }
      }
    },

    /** Finds one satellite, or null if its place is not known. */
    find(catalogueNumber: number, place: Place, time: number, speed: number): Sighting | null {
      const row = rows.get(catalogueNumber)
      if (!row) return null
      const reader = trackers[row.slice]?.find(place, time, speed)
      return reader ? readSighting(reader, row.index, place) : null
    },
  }
}

/** Reads everything about one satellite, or null if there is no answer for it. */
export function readSighting(
  reader: SightingReader,
  index: number,
  observer: Place,
): Sighting | null {
  const offset = reader.offset(index)
  if (!offset) return null
  return {
    position: toSkyPosition(offset),
    // These axes turn with the Earth already, so there is no turn left to undo.
    heightKm: eciToGeodetic(earthFixedFrom(observer)(offset), 0).height,
    motion: reader.motion(index),
    speedKmS: reader.speedKmS(index),
    isSunlit: reader.isSunlit(index),
  }
}
