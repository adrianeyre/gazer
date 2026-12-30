import type { SatelliteKind } from '../../data/satellites/satellite-kind.ts'

/** The models that NASA made of real spacecraft. `iss-large` is chosen by `load-model.ts`. */
export type ScannedModel =
  | 'iss'
  | 'hubble'
  | 'aqua'
  | 'aura'
  | 'cubesat'
  | 'cygnss'
  | 'fermi'
  | 'goes'
  | 'gpm'
  | 'landsat8'
  | 'npp'
  | 'sentinel6'
  | 'ssl1300'
  | 'tdrs'
/** Those that `build-satellite.ts` makes from shapes. */
export type BuiltModel =
  'tiangong' | 'starlink' | 'navigation' | 'observer' | 'rocket' | 'debris' | 'satellite'
export type SatelliteModel = ScannedModel | BuiltModel

export interface ModelChoice {
  model: SatelliteModel
  /** Whether it shows this very satellite, or one made to the same design. If not, the page says so. */
  isExact: boolean
}

/** By CelesTrak's names. The first that matches is used. */
const BY_NAME: readonly (readonly [names: RegExp, model: SatelliteModel, isExact: boolean])[] = [
  [/ DEB\b/, 'debris', false],
  [/ R\/B\b/, 'rocket', false],
  [/^ISS\b/, 'iss', true],
  [/^(TIANGONG|CSS)\b/i, 'tiangong', true],
  [/^(HST|HUBBLE)\b/, 'hubble', true],
  [/^STARLINK\b/, 'starlink', true],
  [/^AQUA\b/, 'aqua', true],
  [/^AURA\b/, 'aura', true],
  [/^LANDSAT [89]\b/, 'landsat8', true],
  [/^GOES 1[6-9]\b/, 'goes', true],
  [/^(SUOMI NPP|NOAA 2[01])\b/, 'npp', true],
  [/^CYGFM/, 'cygnss', true],
  [/^SENTINEL-6/, 'sentinel6', true],
  [/^(FGRST|GLAST|FERMI)/, 'fermi', true],
  [/^GPM/, 'gpm', true],
  [/^TDRS/, 'tdrs', true],
  // Communications satellites that stay over one place. Many are of this design, or much like it.
  [
    /^(INTELSAT|EUTELSAT|ASTRA|SES-|ECHOSTAR|DIRECTV|GALAXY|ANIK|HOTBIRD|INMARSAT|NIMIQ|SKY|TELSTAR|VIASAT|ASIASAT|AMC-|NSS-|YAMAL|EXPRESS|BSAT|JCSAT|OPTUS|THAICOM|STAR ONE|ARABSAT|BADR|TURKSAT|HISPASAT|KOREASAT|APSTAR|CHINASAT|GSAT-|SIRIUS|XM-)/,
    'ssl1300',
    false,
  ],
  // Small ones, the size of a shoebox or so.
  [
    /^(FLOCK|LEMUR|DOVE|SPACEBEE|SWARM|ICEYE|SKYSAT|GRUS|PLANETUM|TIGRIS|CUTE-|AEROCUBE|TOMORROW-S|NUSAT|BRO-|ASTROCAST|KEPLER-|.*CUBE)/,
    'cubesat',
    false,
  ],
]

const BY_KIND: Readonly<Record<SatelliteKind, SatelliteModel>> = {
  spaceStations: 'satellite',
  starlink: 'starlink',
  navigation: 'navigation',
  weather: 'observer',
  otherSatellites: 'satellite',
}

/** Chooses what to show for a satellite. */
export function chooseModel(name: string, kind: SatelliteKind): ModelChoice {
  const [, model, isExact] = BY_NAME.find(([names]) => names.test(name)) ?? []
  if (model !== undefined && isExact !== undefined) return { model, isExact }
  return { model: BY_KIND[kind], isExact: false }
}
