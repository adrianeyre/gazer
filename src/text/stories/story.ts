import type { Source, Words } from '../learn/article.ts'

/** What there is to read about a Landmark. */
export interface Story {
  standard: Words
  /** For Kid mode. */
  kid: Words
  /** Where to check it, or read more. */
  sources: readonly Source[]
}
