import type { SkyDirection } from './sky-position.ts'

/** What decides whether a Sky Object is Visible. Aircraft say too little about themselves to tell. */
export type Sighting =
  | { kind: 'aircraft' }
  | {
      /** The Sun, the Moon, a planet or a star. */
      kind: 'natural'
      elevation: number
      magnitude: number
    }
  | {
      kind: 'satellite'
      elevation: number
      /** False in the Earth's shadow. */
      isSunlit: boolean
      /** Whether it is a space station or on the Bright List. */
      isBright: boolean
    }

export type NotVisibleReason =
  'below-horizon' | 'daylight' | 'twilight' | 'too-faint' | 'not-bright' | 'in-shadow'

export type Visibility = { isVisible: true } | { isVisible: false; reason: NotVisibleReason }

/** Satellites need the Sun to be at least this far below the horizon. */
const SATELLITE_SUN_ELEVATION = -6

/**
 * The faintest magnitude that can be seen, for the Sun's elevation in degrees. Between two steps it
 * is in proportion. These are estimates for a clear, dark place. The sky's definite points are that
 * the brightest stars show at the end of civil twilight (-6), and the faintest at the end of
 * astronomical twilight (-18).
 */
const FAINTEST_VISIBLE = [
  { sun: -18, magnitude: 6.5 },
  { sun: -15, magnitude: 5.8 },
  { sun: -12, magnitude: 4.5 },
  { sun: -9, magnitude: 2.5 },
  { sun: -6, magnitude: 1 },
  // About when Jupiter shows, and then Venus.
  { sun: -4, magnitude: -2 },
  { sun: -2, magnitude: -4 },
  // Venus never passes -4.9, so by day this leaves only the Sun and the Moon. A Moon within about 15
  // degrees of the Sun is too thin and faint to pass.
  { sun: 0, magnitude: -5 },
] as const

const DARKEST = FAINTEST_VISIBLE[0]
const BY_DAY = FAINTEST_VISIBLE[FAINTEST_VISIBLE.length - 1] ?? DARKEST

/** The faintest magnitude that is Visible with the Sun at this elevation. */
export function faintestVisible(sunElevation: number): number {
  const next = FAINTEST_VISIBLE.findIndex(({ sun }) => sun >= sunElevation)
  const after = FAINTEST_VISIBLE[next]
  if (!after) return BY_DAY.magnitude
  const before = FAINTEST_VISIBLE[next - 1]
  if (!before) return DARKEST.magnitude
  const amount = (sunElevation - before.sun) / (after.sun - before.sun)
  return before.magnitude + amount * (after.magnitude - before.magnitude)
}

/** Whether the sky is dark enough to see a satellite. */
export const isDarkForSatellites = (sunElevation: number) => sunElevation <= SATELLITE_SUN_ELEVATION

export const isOverhead = ({ elevation }: Pick<SkyDirection, 'elevation'>) => elevation > 0

/**
 * The one rule for whether a Sky Object is Visible, and if not, why (ADR-0006). It ignores cloud,
 * moonlight and street lights. Aircraft get null, because they are not marked either way.
 */
export function findVisibility(
  sighting: Exclude<Sighting, { kind: 'aircraft' }>,
  sunElevation: number,
): Visibility
export function findVisibility(sighting: Sighting, sunElevation: number): Visibility | null
export function findVisibility(sighting: Sighting, sunElevation: number): Visibility | null {
  if (sighting.kind === 'aircraft') return null
  if (!isOverhead(sighting)) return notVisible('below-horizon')
  const skyTooBright = notVisible(sunElevation >= 0 ? 'daylight' : 'twilight')

  if (sighting.kind === 'satellite') {
    if (!sighting.isBright) return notVisible('not-bright')
    if (!isDarkForSatellites(sunElevation)) return skyTooBright
    return sighting.isSunlit ? { isVisible: true } : notVisible('in-shadow')
  }
  if (sighting.magnitude > DARKEST.magnitude) return notVisible('too-faint')
  return sighting.magnitude <= faintestVisible(sunElevation) ? { isVisible: true } : skyTooBright
}

const notVisible = (reason: NotVisibleReason): Visibility => ({ isVisible: false, reason })
