import type { Units } from '../../store/settings-store.ts'

/** Words that are the same in any units, or a version for each. */
export type Words = string | Readonly<Record<Units, string>>

/** What a part of an article is about. The headings are in `en.ts`. */
export type Topic =
  | 'inside'
  | 'surface'
  | 'air'
  | 'moons'
  | 'rings'
  | 'missions'
  | 'look'
  | 'story'
  | 'work'
  | 'design'
  | 'history'

export interface Source {
  name: string
  url: string
}

/** What there is to learn about something, beyond what its card works out. */
export interface Article {
  intro: Words
  parts: readonly (readonly [topic: Topic, words: Words])[]
  /** For Kid mode, in place of all of the above. */
  kid: readonly Words[]
  /** Where to check it, or read more. */
  sources: readonly Source[]
}
