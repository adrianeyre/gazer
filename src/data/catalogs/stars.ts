import { unpackStars, type Star } from './star-format.ts'
import STAR_NAMES_FILE from './star-names.json'
import STARS_FILE from './stars.bin?inline'

export type { Star }

/** Every star to magnitude 6.5, about the faintest that anyone can see, with the brightest first. */
export const STARS: readonly Star[] = unpackStars(decode(STARS_FILE))

export interface NamedStar extends Star {
  name: string
  /** Its place in `STARS`. */
  index: number
}

/** The 100 brightest stars that have names of their own, with the brightest first. */
export const NAMED_STARS: readonly NamedStar[] = STAR_NAMES_FILE.map(({ star, name }) => ({
  ...starAt(star),
  name,
  index: star,
}))

/** Finds a star by its place in the list, which is how the other files give it. */
export function starAt(index: number): Star {
  const star = STARS[index]
  if (!star) throw new Error(`There is no star ${index}`)
  return star
}

/** The file is small enough to be part of the code, so the stars are there from the first frame. */
function decode(dataUrl: string): Uint8Array {
  const text = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
  return Uint8Array.from(text, (character) => character.charCodeAt(0))
}
