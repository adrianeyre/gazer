import CONSTELLATIONS_FILE from './constellations.json'

export interface Constellation {
  /** The International Astronomical Union's three letters, such as "Ori". This never changes. */
  id: string
  name: string
  /** Where to write its name, in J2000 degrees. Serpens is in two parts, each with its own. */
  labels: readonly { text: string; rightAscension: number; declination: number }[]
  /** Each is a run of stars to join in order, given by their places in `STARS`. */
  lines: readonly (readonly number[])[]
}

/** All 88 constellations, with the best known first. */
export const CONSTELLATIONS: readonly Constellation[] = CONSTELLATIONS_FILE
