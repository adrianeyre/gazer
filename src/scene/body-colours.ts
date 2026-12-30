import type { SolarBody } from '../astro/orbits.ts'

/** The Sun, the Moon and the planets have the same colours in every view. */
export const BODY_COLOURS: Record<SolarBody, string> = {
  Sun: '#ffdf8a',
  Mercury: '#c4bcb2',
  Venus: '#fffbe6',
  Earth: '#6db3ff',
  Moon: '#fffaed',
  Mars: '#ff7d4d',
  Jupiter: '#f5d7a8',
  Saturn: '#e6c878',
  Uranus: '#a5ecec',
  Neptune: '#7f9dff',
}
