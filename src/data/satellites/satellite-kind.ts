/**
 * The groups that people can switch on and off. They are Gazer's own, not CelesTrak's: a satellite is
 * in exactly one, and its name decides which, so nothing more is downloaded to find out. Each has the
 * name of the filter in `layer-store.ts` that switches it.
 */
export type SatelliteKind =
  'spaceStations' | 'starlink' | 'navigation' | 'weather' | 'otherSatellites'

/**
 * Satellites that tell receivers where they are: GPS, GLONASS, Galileo, BeiDou, QZSS and NavIC.
 * Communications satellites that also carry a navigation signal, such as GSAT-8, are not included.
 */
const NAVIGATION = [
  /^NAVSTAR /,
  /\[GLONASS/,
  // India's communications satellites are called GSAT-8 and so on.
  /^GSAT0\d+ \(GALILEO/,
  /^BEIDOU/,
  /^QZS-/,
  /^IRNSS-/,
  /^NVS-\d/,
]

/** The families in CelesTrak's own weather group on 2026-12-29, and two more made for weather. */
const WEATHER = [
  /^ARKTIKA-M/,
  /^CYGFM/,
  /^DMSP /,
  /^ELEKTRO-L/,
  /^EWS-G/,
  /^FENGYUN /,
  // Its twin, GEO-KOMPSAT-2B, watches the sea.
  /^GEO-KOMPSAT-2A/,
  /^GOES /,
  /^HIMAWARI/,
  /^INSAT-3D/,
  /^METEOR-M/,
  /^METEOSAT/,
  /^METOP/,
  /^MTG-/,
  /^NOAA \d/,
  /^SENTINEL-3/,
  /^TIANMU-1 /,
  /^WSF-M/,
  // These two are not in CelesTrak's group.
  /^ARCTIC WEATHER SATELLITE/,
  /^TOMORROW-S\d/,
]

/** Rockets and pieces keep the name of the satellite they came from, but do none of its work. */
const NOT_A_SATELLITE = / (R\/B|DEB)\b/

/**
 * Which group a satellite is in, from CelesTrak's name for it. The space stations are known by
 * catalogue number instead, because their modules and visiting ships share their names.
 */
export function findKind(name: string): Exclude<SatelliteKind, 'spaceStations'> {
  const isOneOf = (names: readonly RegExp[]) => names.some((pattern) => pattern.test(name))
  if (NOT_A_SATELLITE.test(name)) return 'otherSatellites'
  if (/^STARLINK\b/.test(name)) return 'starlink'
  if (isOneOf(NAVIGATION)) return 'navigation'
  if (isOneOf(WEATHER)) return 'weather'
  return 'otherSatellites'
}
