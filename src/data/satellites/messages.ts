import type { Place } from '../../astro/place.ts'
import type { GroupDownload, SatelliteInfo } from './satellite.ts'
import type { Trail } from './trail.ts'
import type { Prediction } from './visible-passes.ts'

/** Asks where every satellite in one slice is, for one Observer. */
export interface SightRequest {
  type: 'sight'
  slice: number
  /** Comes back with the answer, to show which place it is for. */
  round: number
  place: Place
  time: number
}

export interface SightAnswer {
  type: 'sighted'
  slice: number
  round: number
  time: number
  /** One row for each satellite in the slice, in the same order, as `sightings.ts` describes. */
  sightings: Float32Array<ArrayBuffer>
}

/** Asks for the path of one satellite around a time. */
export interface TrailRequest {
  type: 'trail'
  /** Comes back with the answer, to show which data it is for. */
  round: number
  catalogueNumber: number
  time: number
}

export interface TrailAnswer {
  type: 'trailed'
  round: number
  trail: Trail
}

/** Asks for the Visible Passes of one satellite in the 7 days after a time. */
export interface PassRequest {
  type: 'predict'
  /** Comes back with the answer, to show which place and data it is for. */
  round: number
  catalogueNumber: number
  place: Place
  from: number
}

export interface PassAnswer {
  type: 'predicted'
  round: number
  prediction: Prediction
}

/** Replaces every satellite with those in these downloads. */
export interface LoadRequest {
  type: 'load'
  downloads: GroupDownload[]
}

export interface LoadAnswer {
  type: 'loaded'
  /** The satellites in each slice. The first slice is the default ones. */
  slices: SatelliteInfo[][]
}

/**
 * What the page asks of the worker. Every task has the number of the latest load it knows of. The
 * worker ignores what is for an earlier one, and its answer says which it is for.
 */
export type SatelliteTask = (LoadRequest | SightRequest | TrailRequest | PassRequest) & {
  load: number
}
export type SatelliteAnswer = (LoadAnswer | SightAnswer | TrailAnswer | PassAnswer) & {
  load: number
}
