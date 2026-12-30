import type { LandmarkId } from './landmarks'

const FILES = import.meta.glob<string>('./flags/flag-*.svg', {
  // A small one would otherwise be put in the code, and be downloaded with it.
  query: '?url&no-inline',
  import: 'default',
  eager: true,
})

/**
 * Where to load the flag of a land. A Country has the one that the United Nations flies. A Territory
 * has one only if it is its own, official and not disputed (ADR-0009).
 */
export const flagOf = (land: LandmarkId): string | null =>
  FILES[`./flags/flag-${land.toLowerCase()}.svg`] ?? null
