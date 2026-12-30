import { MathUtils } from 'three'
import type { Line } from '../../data/landmarks/shape-format.ts'
import { placeToGlobe } from './globe-space.ts'

/** A longer piece than this, in degrees, would leave its way over the ground, or go under it. */
const LONGEST = 1

/** Lines over the ground as pairs of points in the scene, for `LineSegmentsGeometry`. */
export function linesToPairs(lines: readonly Line[], heightKm: number): Float32Array {
  const pairs: number[] = []
  for (const line of lines) {
    let before: number[] | null = null
    const add = (longitude: number, latitude: number) => {
      const at = placeToGlobe({ latitude, longitude, heightKm }).toArray()
      if (before) pairs.push(...before, ...at)
      before = at
    }
    for (let index = 0; index < line.length; index += 2) {
      const [longitude = 0, latitude = 0] = [line[index], line[index + 1]]
      const [x = longitude, y = latitude] = index === 0 ? [] : [line[index - 2], line[index - 1]]
      const steps = Math.ceil(Math.max(Math.abs(longitude - x), Math.abs(latitude - y)) / LONGEST)
      for (let step = 1; step < steps; step += 1) {
        const part = step / steps
        add(MathUtils.lerp(x, longitude, part), MathUtils.lerp(y, latitude, part))
      }
      add(longitude, latitude)
    }
  }
  return new Float32Array(pairs)
}
