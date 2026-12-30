import { fetchFromSource, SourceError } from '../source.ts'
import { checkGroup, type SatelliteGroup } from './celestrak.ts'

/** The groups that load without being asked for, and that each deploy publishes a copy of. */
export const DEFAULT_GROUPS = ['stations', 'visual'] as const
export type DefaultGroup = (typeof DEFAULT_GROUPS)[number]

export const isDefaultGroup = (group: SatelliteGroup): group is DefaultGroup => group !== 'active'

export interface Download {
  /** CelesTrak's CSV, unchanged and checked. */
  csv: string
  /** When it came from CelesTrak, however it got here. */
  fetchedAt: number
}

const TIMEOUT_MS = 30_000

/** Where the site holds its copy of a group. `scripts/copy-orbital-data.ts` puts it there. */
export const publishedPath = (group: DefaultGroup) => `orbital-data/${group}.json`

/** Fetches the copy published with a site. Rejects with a SourceError if there is no usable one. */
export async function fetchPublishedCopy(
  group: DefaultGroup,
  /** The site's address, which ends with a slash. */
  site = '/',
): Promise<Download> {
  const { text } = await fetchFromSource(`${site}${publishedPath(group)}`, {
    timeoutMs: TIMEOUT_MS,
  })
  return readCopy(text, group)
}

/** Reads a copy. Throws a SourceError if anything is wrong with it. */
export function readCopy(text: string, group: DefaultGroup): Download {
  let copy: unknown
  try {
    copy = JSON.parse(text)
  } catch {
    // A development server answers with the home page.
    throw new SourceError('no published copy')
  }
  if (!isDownload(copy)) throw new SourceError('the published copy is malformed')
  checkGroup(copy.csv, group)
  return { csv: copy.csv, fetchedAt: copy.fetchedAt }
}

export function isDownload(value: unknown): value is Download {
  return (
    typeof value === 'object' &&
    value !== null &&
    'csv' in value &&
    typeof value.csv === 'string' &&
    'fetchedAt' in value &&
    typeof value.fetchedAt === 'number'
  )
}
