import type { SolarBody } from '../../astro/orbits.ts'

export interface BodyNumbers {
  /** From one noon to the next. For the Sun, one turn at its equator. */
  dayHours: number
  /** Once round the Sun, or for the Moon, once round the Earth. The Sun has none. */
  yearDays: number | null
  /** At its surface, or where the air presses as hard as ours does, in metres a second squared. */
  gravity: number
  /** Its average, there too. */
  temperatureC: number
  moons: number | null
  massEarths: number
  /** How far its axis leans from upright. */
  tiltDegrees: number
}

/**
 * From NASA's planetary fact sheets and its page about each, as of 29 December 2026. The numbers of
 * moons are those that the page about each planet gives.
 */
export const BODY_NUMBERS: Readonly<Record<SolarBody, BodyNumbers>> = {
  Sun: {
    dayHours: 25 * 24,
    yearDays: null,
    gravity: 274,
    temperatureC: 5500,
    moons: null,
    massEarths: 333_000,
    tiltDegrees: 7.25,
  },
  Moon: {
    dayHours: 708.7,
    yearDays: 27.3,
    gravity: 1.6,
    temperatureC: -20,
    moons: null,
    massEarths: 0.0123,
    tiltDegrees: 6.7,
  },
  Mercury: {
    dayHours: 4222.6,
    yearDays: 88,
    gravity: 3.7,
    temperatureC: 167,
    moons: 0,
    massEarths: 0.0553,
    tiltDegrees: 0.034,
  },
  Venus: {
    dayHours: 2802,
    yearDays: 224.7,
    gravity: 8.9,
    temperatureC: 464,
    moons: 0,
    massEarths: 0.815,
    tiltDegrees: 177.4,
  },
  Earth: {
    dayHours: 24,
    yearDays: 365.2,
    gravity: 9.8,
    temperatureC: 15,
    moons: 1,
    massEarths: 1,
    tiltDegrees: 23.4,
  },
  Mars: {
    dayHours: 24.7,
    yearDays: 687,
    gravity: 3.7,
    temperatureC: -65,
    moons: 2,
    massEarths: 0.107,
    tiltDegrees: 25.2,
  },
  Jupiter: {
    dayHours: 9.9,
    yearDays: 4331,
    gravity: 23.1,
    temperatureC: -110,
    moons: 115,
    massEarths: 317.8,
    tiltDegrees: 3.1,
  },
  Saturn: {
    dayHours: 10.7,
    yearDays: 10_747,
    gravity: 9,
    temperatureC: -140,
    moons: 274,
    massEarths: 95.2,
    tiltDegrees: 26.7,
  },
  Uranus: {
    dayHours: 17.2,
    yearDays: 30_589,
    gravity: 8.7,
    temperatureC: -195,
    moons: 28,
    massEarths: 14.5,
    tiltDegrees: 97.8,
  },
  Neptune: {
    dayHours: 16.1,
    yearDays: 59_800,
    gravity: 11,
    temperatureC: -200,
    moons: 16,
    massEarths: 17.1,
    tiltDegrees: 28.3,
  },
}
