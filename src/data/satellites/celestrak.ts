import { fetchFromSource, SourceError } from '../source.ts'
import { splitCsvRow } from './csv.ts'

/** Space stations, the Bright List and the full catalogue, under CelesTrak's names for them. */
export type SatelliteGroup = 'stations' | 'visual' | 'active'

/** CelesTrak updates every 2 hours and asks for data to be downloaded once per update. */
export const KEEP_MS = 2 * 60 * 60_000

/** How much the full catalogue downloads. CelesTrak does not compress it. Measured on 2026-12-29. */
export const FULL_CATALOGUE_SIZE = '2.6 MB'

// Long enough for each on a slow phone connection. The full catalogue is by far the largest. The
// others are 25 kB or less, and the last download is not used until they fail.
const TIMEOUT_MS: Record<SatelliteGroup, number> = {
  stations: 15_000,
  visual: 15_000,
  active: 60_000,
}

// Well under the real sizes on 2026-12-29, which were 17, 156 and 17,019.
const FEWEST_SATELLITES: Record<SatelliteGroup, number> = {
  stations: 5,
  visual: 100,
  active: 10_000,
}

const isNumber = (value: string) => /^[+-]?(\d+\.?\d*|\.\d+)(E[+-]?\d+)?$/i.test(value)

// The columns that satellite.js needs to work out a position, and the ones that identify it.
const REQUIRED_COLUMNS: Record<string, (value: string) => boolean> = {
  OBJECT_NAME: (value) => value !== '',
  OBJECT_ID: () => true,
  EPOCH: (value) => /^\d{4}-\d\d-\d\dT[\d:.]+$/.test(value) && !Number.isNaN(Date.parse(value)),
  MEAN_MOTION: isNumber,
  ECCENTRICITY: isNumber,
  INCLINATION: isNumber,
  RA_OF_ASC_NODE: isNumber,
  ARG_OF_PERICENTER: isNumber,
  MEAN_ANOMALY: isNumber,
  // 6 digits since July 2026, and CelesTrak expects up to 9.
  NORAD_CAT_ID: (value) => /^\d{1,9}$/.test(value),
  BSTAR: isNumber,
  MEAN_MOTION_DOT: isNumber,
  MEAN_MOTION_DDOT: isNumber,
}

/** Fetches a group from CelesTrak as CSV. Rejects with a SourceError if it fails or is malformed. */
export async function fetchGroup(group: SatelliteGroup): Promise<string> {
  const { text: csv } = await fetchFromSource(
    `https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=csv`,
    { timeoutMs: TIMEOUT_MS[group] },
  )
  checkGroup(csv, group)
  return csv
}

/** Throws a SourceError unless this could be the whole of a group. */
export function checkGroup(csv: string, group: SatelliteGroup): void {
  checkCsv(csv, FEWEST_SATELLITES[group])
}

/** Throws a SourceError unless every row is complete. The text itself is never changed. */
export function checkCsv(csv: string, fewestSatellites: number): void {
  // Without its last line ending, the final row may have been cut short.
  if (!csv.endsWith('\n')) throw new SourceError('CSV is cut short')

  const [header = '', ...rows] = csv.trimEnd().split(/\r?\n/)
  const columns = splitCsvRow(header)
  const checks = Object.entries(REQUIRED_COLUMNS).map(([name, isValid]) => ({
    index: columns.indexOf(name),
    isValid,
  }))
  if (checks.some(({ index }) => index === -1)) throw new SourceError('CSV lacks a column')

  if (rows.length < fewestSatellites) throw new SourceError('CSV has too few satellites')

  const isValidRow = (row: string) => {
    const values = splitCsvRow(row)
    return (
      values.length === columns.length &&
      checks.every(({ index, isValid }) => isValid(values[index] ?? ''))
    )
  }
  if (!rows.every(isValidRow)) throw new SourceError('CSV has a malformed row')
}
