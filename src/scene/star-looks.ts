import { Color, MathUtils } from 'three'
import { labelDensity } from './label-density.ts'

/*
 * How much of the sky to draw for the height of the view, in degrees. A wide view holds so many stars
 * that the faint ones would hide the patterns the bright ones make.
 */

/** The faintest magnitude drawn. From a view 30 degrees high, that is every star. */
export const faintestDrawn = (fieldOfView: number) => 7.25 - fieldOfView / 40

/** The faintest magnitude drawn as a ring, for stars that are Overhead but not Visible. */
export const faintestRing = (fieldOfView: number) => 5 - fieldOfView / 30

/** The faintest magnitude that has its name beside it. */
export const faintestNamed = (fieldOfView: number) =>
  4 - fieldOfView / 30 + labelDensity().fainterStars

/**
 * The colours of stars by their B-V colour index. They are close to a hot body's true colours, made a
 * little stronger, because a dot a few pixels wide shows little colour.
 */
const STAR_COLOURS = [
  { index: -0.3, colour: new Color('#9ab4ff') },
  { index: 0, colour: new Color('#c6d6ff') },
  { index: 0.3, colour: new Color('#ffffff') },
  { index: 0.6, colour: new Color('#fff3df') },
  { index: 1, colour: new Color('#ffdcae') },
  { index: 1.5, colour: new Color('#ffb676') },
  { index: 2, colour: new Color('#ff9250') },
] as const

export function starColour(colourIndex: number): Color {
  const [bluest] = STAR_COLOURS
  const after = STAR_COLOURS.find(({ index }) => index >= colourIndex)
  const before = STAR_COLOURS.findLast(({ index }) => index <= colourIndex) ?? bluest
  if (!after || after.index === before.index) return before.colour.clone()
  const amount = MathUtils.clamp(
    MathUtils.inverseLerp(before.index, after.index, colourIndex),
    0,
    1,
  )
  return before.colour.clone().lerp(after.colour, amount)
}
