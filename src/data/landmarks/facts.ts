import type { ContinentId, LandmarkId } from './landmarks'

/** What a Capital is for, if a Country has more than one or its status is unusual. */
export type Role =
  | 'official'
  | 'government'
  | 'parliament'
  | 'courts'
  | 'temporary'
  | 'unofficial'
  | 'unsettled'
  | 'claimed'
  | 'mainTown'

export interface Capital {
  name: string
  role?: Role
  /** Its number in GeoNames, as in the list of Cities. */
  geonameId?: number
}

export interface Population {
  count: number
  year: number
}

export interface HighestPoint {
  name: string
  heightM: number
}

/** What the card of a Country or Territory says. A Territory leaves out what it lacks. */
export interface LandFacts {
  capitals?: Capital[]
  population?: Population
  areaKm2: number
  /** The official ones, or the main ones where the law names none. */
  languages?: string[]
  currencies?: string[]
  /** One for each different time that its clocks show, the Capital's first. */
  timeZones: string[]
  highest?: HighestPoint
  /** Those it has a land border with. */
  neighbours: LandmarkId[]
}

/** What a continent's card says. Antarctica leaves out what it does not have. */
export interface ContinentFacts {
  areaKm2: number
  population?: Population
  highest: HighestPoint & { land?: LandmarkId }
  longestRiver?: { name: string; lengthKm: number }
}

export interface LandmarkFacts {
  lands: Record<LandmarkId, LandFacts>
  continents: Record<ContinentId, ContinentFacts>
}
