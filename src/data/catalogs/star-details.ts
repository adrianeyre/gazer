/** How far it is in light-years, its spectral type, and what astronomers call it. */
export type StarDetailRow = readonly [
  lightYears: number | null,
  spectrum: string | null,
  designation: string | null,
]

export interface StarDetails {
  lightYears: number | null
  /** Such as "G2V". The first letter says how hot it is, from O to M. */
  spectrum: string | null
  /** Such as "Alpha Centauri". */
  designation: string | null
  /** How much visible light it gives off, next to the Sun. */
  luminosity: number | null
}

const LIGHT_YEARS_PER_PARSEC = 3.261564
/** How bright the Sun would look from 10 parsecs away. */
const SUN_MAGNITUDE = 4.83

export function toStarDetails(
  [lightYears, spectrum, designation]: StarDetailRow,
  magnitude: number,
): StarDetails {
  const parsecs = lightYears === null ? null : lightYears / LIGHT_YEARS_PER_PARSEC
  return {
    lightYears,
    spectrum,
    designation,
    luminosity:
      parsecs === null
        ? null
        : 10 ** (0.4 * (SUN_MAGNITUDE - magnitude + 5 * Math.log10(parsecs / 10))),
  }
}

/** Its surface temperature in kelvins, from its colour (Ballesteros, 2012). */
export const starTemperatureK = (colourIndex: number): number =>
  4600 * (1 / (0.92 * colourIndex + 1.7) + 1 / (0.92 * colourIndex + 0.62))
