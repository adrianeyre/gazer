import { Color, MathUtils } from 'three'

export interface SkyColours {
  /** Straight up. */
  zenith: Color
  /** Just above the horizon. */
  horizon: Color
  /** Added low in the sky, on the Sun's side. */
  glow: Color
  /** Below the horizon. */
  ground: Color
}

interface Step extends SkyColours {
  /** The Sun's elevation, in degrees. */
  sun: number
}

const NIGHT = step(-18, '#040712', '#0e1830', '#000000', '#04060a')
const DAY = step(15, '#2a68b8', '#7fb2dc', '#000000', '#344034')

/** From night to day. Between two steps, each colour is a blend of both. */
const STEPS: readonly Step[] = [
  NIGHT,
  // The ends of nautical and civil twilight.
  step(-12, '#070e26', '#1a2b52', '#2b1a1c', '#06090f'),
  step(-6, '#142650', '#3c5482', '#8a4a30', '#0a0f17'),
  // Golden hour.
  step(0, '#2c5490', '#8093ab', '#c0703a', '#1a1f22'),
  step(6, '#2f6ab2', '#86aecf', '#8a6030', '#2a322c'),
  DAY,
]

/** The colours of the sky for the Sun's elevation, in degrees. */
export function skyColours(sunElevation: number): SkyColours {
  const after = STEPS.find(({ sun }) => sun >= sunElevation) ?? DAY
  const before = STEPS.findLast(({ sun }) => sun <= sunElevation) ?? NIGHT
  const amount = before === after ? 0 : MathUtils.inverseLerp(before.sun, after.sun, sunElevation)
  const blend = (colour: keyof SkyColours) => before[colour].clone().lerp(after[colour], amount)
  return {
    zenith: blend('zenith'),
    horizon: blend('horizon'),
    glow: blend('glow'),
    ground: blend('ground'),
  }
}

function step(sun: number, zenith: string, horizon: string, glow: string, ground: string): Step {
  return {
    sun,
    zenith: new Color(zenith),
    horizon: new Color(horizon),
    glow: new Color(glow),
    ground: new Color(ground),
  }
}
