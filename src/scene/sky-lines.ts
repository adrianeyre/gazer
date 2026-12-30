import { COMPASS_POINTS } from '../astro/compass.ts'
import type { SkyDirection } from '../astro/sky-position.ts'
import { LINES_DISTANCE, toScene } from './scene-space.ts'

const ELEVATION_STEP = 10
const AZIMUTH_STEP = 15
/** Only north, east, south and west go all the way up, or the lines would crowd together. */
const CROWDED_ABOVE = 80
/** How finely a curve is drawn. */
const CURVE_STEP = 2.5

export interface SkyLabel extends SkyDirection {
  text: string
}

export const COMPASS_LABELS: readonly SkyLabel[] = COMPASS_POINTS.map(({ short, azimuth }) => ({
  text: short,
  azimuth,
  elevation: 0,
}))

/** The elevations, written up each of the four lines that reach the top. */
export const GRID_LABELS: readonly SkyLabel[] = steps(0, 360, 90).flatMap((azimuth) =>
  steps(ELEVATION_STEP, 90, ELEVATION_STEP).map((elevation) => ({
    text: `${elevation}°`,
    azimuth,
    elevation,
  })),
)

/** The points of the horizon, two for each piece of line. */
export const HORIZON_LINE = circle(0)

/** The points of the azimuth and elevation grid, two for each piece of line. */
export const GRID_LINES = new Float32Array([
  ...steps(ELEVATION_STEP, 90, ELEVATION_STEP).flatMap((elevation) => [...circle(elevation)]),
  ...steps(0, 360, AZIMUTH_STEP).flatMap((azimuth) =>
    steps(0, azimuth % 90 === 0 ? 90 : CROWDED_ABOVE, CURVE_STEP).flatMap((elevation) =>
      piece({ azimuth, elevation }, { azimuth, elevation: elevation + CURVE_STEP }),
    ),
  ),
])

function circle(elevation: number): Float32Array {
  return new Float32Array(
    steps(0, 360, CURVE_STEP).flatMap((azimuth) =>
      piece({ azimuth, elevation }, { azimuth: azimuth + CURVE_STEP, elevation }),
    ),
  )
}

function piece(from: SkyDirection, to: SkyDirection): number[] {
  return [...toScene(from, LINES_DISTANCE), ...toScene(to, LINES_DISTANCE)]
}

/** The numbers from `start` up to, but not including, `end`. */
function steps(start: number, end: number, step: number): number[] {
  return Array.from({ length: Math.ceil((end - start) / step) }, (_, index) => start + index * step)
}
