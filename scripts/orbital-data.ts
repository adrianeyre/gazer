import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fetchGroup, KEEP_MS } from '../src/data/satellites/celestrak.ts'
import {
  DEFAULT_GROUPS,
  fetchPublishedCopy,
  publishedPath,
  readCopy,
  type DefaultGroup,
  type Download,
} from '../src/data/satellites/published-copy.ts'
import { SourceError } from '../src/data/source.ts'

/**
 * Puts a copy of each default group in a folder. Each comes from CelesTrak, or else from the live
 * site, with the time it first came from CelesTrak. Throws if a group can be had from neither.
 * Returns a line to print for each.
 */
export async function copyOrbitalData(folder: string, liveSite: string): Promise<string[]> {
  const lines: string[] = []
  for (const group of DEFAULT_GROUPS) {
    // CelesTrak asks for one download at a time.
    // oxlint-disable-next-line no-await-in-loop
    lines.push(await copyGroup(group, join(folder, publishedPath(group)), liveSite))
  }
  return lines
}

async function copyGroup(group: DefaultGroup, file: string, liveSite: string): Promise<string> {
  const made = readMade(group, file)
  const age = made ? Date.now() - made.fetchedAt : Infinity
  // CelesTrak asks for data to be downloaded once per update, and blocks addresses that ignore it.
  if (age >= 0 && age < KEEP_MS) return `${group}: kept the copy made less than 2 hours ago`

  let copy: Download
  let source = 'CelesTrak'
  try {
    copy = { csv: await fetchGroup(group), fetchedAt: Date.now() }
  } catch (error) {
    if (!(error instanceof SourceError)) throw error
    copy = await fetchPublishedCopy(group, liveSite).catch((siteError: unknown) => {
      throw new Error(
        `No copy of ${group}. CelesTrak: ${error.message}. The live site: ${String(siteError)}`,
        { cause: siteError },
      )
    })
    source = `the live site, because CelesTrak failed (${error.message})`
  }
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(copy))
  return `${group}: copied from ${source}, downloaded ${new Date(copy.fetchedAt).toISOString()}`
}

/** Reads the copy that an earlier run made, if there is a usable one. */
function readMade(group: DefaultGroup, file: string): Download | null {
  try {
    return readCopy(readFileSync(file, 'utf8'), group)
  } catch {
    return null
  }
}
