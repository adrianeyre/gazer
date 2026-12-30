import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { toDegrees, wrapDegrees } from '../astro/angles.ts'
import type { Place } from '../astro/place.ts'
import type { SkyDirection } from '../astro/sky-position.ts'
import { CONSTELLATIONS } from '../data/catalogs/constellations.ts'
import { starAt } from '../data/catalogs/stars.ts'
import { NARROWEST_FIELD_OF_VIEW, WIDEST_FIELD_OF_VIEW } from './look-direction.ts'
import type { Rect } from './free-area.ts'
import { pointCamera, starsToScene, starVector } from './scene-space.ts'

/** Which way to look, and how much of the sky to show. */
export interface Framing extends SkyDirection {
  fieldOfView: number
}

/** How much of the free part of the view the stars fill. The rest is a margin around them. */
const FILLS = 0.78
/** Each try gets much closer, and the last changes are far less than a pixel. */
const TRIES = 12

/** Finds how to look at stars so that all of them fit in `free`, which is a part of a view of `size`. */
export function frameStars(
  stars: readonly Vector3[],
  size: { width: number; height: number },
  free: Rect,
): Framing | null {
  if (stars.length === 0) return null
  const camera = new PerspectiveCamera(60, size.width / size.height, 0.1, 1000)
  const middle = new Vector3()
  for (const star of stars) middle.add(star)
  let framing: Framing = { ...directionOf(middle), fieldOfView: WIDEST_FIELD_OF_VIEW }

  for (let index = 0; index < TRIES; index += 1) {
    pointCamera(camera, framing, framing.fieldOfView)
    camera.updateMatrixWorld()
    const seen = stars.map((star) => star.clone().project(camera))
    const [left, right] = rangeOf(seen.map(({ x }) => x))
    const [bottom, top] = rangeOf(seen.map(({ y }) => y))
    const across = ((right - left) * size.width) / 2 / (free.width * FILLS)
    const up = ((top - bottom) * size.height) / 2 / (free.height * FILLS)
    const half = Math.tan(MathUtils.degToRad(framing.fieldOfView / 2)) * Math.max(across, up)
    const fieldOfView = MathUtils.clamp(
      toDegrees(2 * Math.atan(half)),
      NARROWEST_FIELD_OF_VIEW,
      WIDEST_FIELD_OF_VIEW,
    )
    // Whatever is at this point of the view should be in its middle, for the stars to be in `free`.
    const shift = new Vector3(
      (left + right) / 2 - (((free.x + free.width / 2) / size.width) * 2 - 1),
      (bottom + top) / 2 - (1 - ((free.y + free.height / 2) / size.height) * 2),
      0.5,
    ).unproject(camera)
    framing = { ...directionOf(shift), fieldOfView }
  }
  return framing
}

const rangeOf = (values: readonly number[]) => [Math.min(...values), Math.max(...values)] as const

const directionOf = ({ x, y, z }: Vector3): SkyDirection => ({
  azimuth: wrapDegrees(toDegrees(Math.atan2(x, -z))),
  elevation: toDegrees(Math.atan2(y, Math.hypot(x, z))),
})

/** Every star of a constellation's lines, on the axes of `starVector`. */
export const constellationStars = (id: string): Vector3[] =>
  [...new Set(CONSTELLATIONS.find((one) => one.id === id)?.lines.flat())].map((star) =>
    starVector(starAt(star)),
  )

/** How to look at a constellation so that it fills the part of the view that is free. */
export function frameConstellation(
  id: string,
  place: Place,
  time: Date,
  size: { width: number; height: number },
  free: Rect,
): Framing | null {
  const turn = starsToScene(place, time)
  return frameStars(
    constellationStars(id).map((star) => star.applyMatrix4(turn)),
    size,
    free,
  )
}
