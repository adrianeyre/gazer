import type { Place } from '../astro/place.ts'
import {
  toSkyPosition,
  type EastNorthUp,
  type SkyDirection,
  type SkyPosition,
} from '../astro/sky-position.ts'
import { findVisibility, type Visibility } from '../astro/visibility.ts'
import { ISS_CATALOGUE_NUMBER, type SatelliteInfo } from '../data/satellites/satellite.ts'
import { visitSatellites } from '../store/satellite-store.ts'
import { DENSITIES, labelDensity } from './label-density.ts'

/** The most labels there can be, whatever the settings say. */
export const MOST_LABELS = DENSITIES.many.satellites

export interface SkySatellite {
  satellite: SatelliteInfo
  position: SkyPosition
  visibility: Visibility
}

/** The satellites that are Overhead, the most important last, so that they are drawn on top. */
export function findSkySatellites(place: Place, time: Date, sun: SkyDirection): SkySatellite[] {
  const found: SkySatellite[] = []
  visitSatellites(place, time, (satellite, offset, isSunlit) => {
    if (!isAboveHorizon(offset)) return
    const position = toSkyPosition(offset)
    const visibility = satelliteVisibility(satellite, position, isSunlit, sun)
    found.push({ satellite, position, visibility })
  })
  return found
}

/** The same as `isOverhead`, but without working out the direction, as most are not Overhead. */
export const isAboveHorizon = ({ up }: EastNorthUp) => up > 0

/** Whether a satellite is Visible. Only space stations and the Bright List ever are. */
export const satelliteVisibility = (
  { isBright }: SatelliteInfo,
  { elevation }: SkyDirection,
  isSunlit: boolean,
  sun: SkyDirection,
): Visibility => findVisibility({ kind: 'satellite', elevation, isSunlit, isBright }, sun.elevation)

export interface Mark {
  /** Which shape the shader draws: a satellite with two panels, the ISS with eight, or a dot. */
  shape: 'satellite' | 'iss' | 'dot'
  /** How wide it is, in pixels. All are far larger than life, because a real one is a point of light. */
  pixels: number
}

export function markOf({ catalogueNumber, kind, isBright }: SatelliteInfo): Mark {
  if (catalogueNumber === ISS_CATALOGUE_NUMBER) return ISS
  if (kind === 'spaceStations') return STATION
  return isBright ? BRIGHT : FAINT
}
const ISS: Mark = { shape: 'iss', pixels: 46 }
const STATION: Mark = { shape: 'satellite', pixels: 32 }
const BRIGHT: Mark = { shape: 'satellite', pixels: 20 }
/** Never Visible. With the full catalogue there can be over a thousand Overhead. */
const FAINT: Mark = { shape: 'satellite', pixels: 12 }

/** Whether a satellite may have a label without being picked out. */
export const mayHaveLabel = ({ kind, isBright }: SatelliteInfo): boolean =>
  kind === 'spaceStations' || (isBright && labelDensity().areBrightLabelled)

/** The satellites to label, the most important first: the selected one, then space stations. */
export function findLabelled<T extends { satellite: SatelliteInfo }>(
  found: readonly T[],
  selectedNumber: number | null,
): T[] {
  const isSelected = ({ satellite }: T) => satellite.catalogueNumber === selectedNumber
  // The most important are last.
  const others = found.filter((one) => mayHaveLabel(one.satellite) && !isSelected(one)).toReversed()
  return [...found.filter(isSelected), ...others].slice(0, labelDensity().satellites)
}
