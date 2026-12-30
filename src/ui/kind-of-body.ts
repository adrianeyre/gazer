import type { SolarBody } from '../astro/orbits.ts'
import { text } from '../text/text.ts'

/** What kind of thing the Sun, the Moon or a planet is, in words. */
export const kindOfBody = (name: SolarBody): string =>
  name === 'Sun' ? text.kinds.sun : name === 'Moon' ? text.kinds.moon : text.kinds.planet
