import { readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { gzipSync } from 'node:zlib'

/** The most the core bundle may weigh once gzipped (PRD 6.6): 1.5 MB. */
export const CORE_BUNDLE_LIMIT = 1_500_000

/** Code and styles only: textures, models and data files are loaded separately. */
const CORE_FILE_TYPES = new Set(['.html', '.css', '.js', '.mjs', '.wasm'])

export interface FileSize {
  path: string
  gzippedBytes: number
}

/** Measures every core file in a build, largest first. */
export function measureCoreBundle(buildFolder: string): FileSize[] {
  return readdirSync(buildFolder, { recursive: true, encoding: 'utf8' })
    .filter((path) => CORE_FILE_TYPES.has(extname(path)))
    .map((path) => ({ path, gzippedBytes: gzipSync(readFileSync(join(buildFolder, path))).length }))
    .toSorted((a, b) => b.gzippedBytes - a.gzippedBytes)
}
