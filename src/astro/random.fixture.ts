import type { Position } from './place.ts'

/** Repeatable numbers from 0 to 1, so that a test that fails with them can be run again. */
export function createRandom(seed = 20261229): () => number {
  let value = seed
  return () => {
    value = (value * 48271) % 2147483647
    return value / 2147483647
  }
}

/** Positions spread evenly over the Earth, then the poles and the edges of the map. */
export function samplePositions(count: number): Position[] {
  const random = createRandom()
  const spread = Array.from({ length: count }, () => ({
    latitude: (Math.asin(random() * 2 - 1) * 180) / Math.PI,
    longitude: random() * 360 - 180,
  }))
  const edges = [-90, -89.95, -45, 0, 45, 89.95, 90].flatMap((latitude) =>
    [-180, -179.999, -0.001, 0, 179.999, 180].map((longitude) => ({ latitude, longitude })),
  )
  return [...spread, ...edges]
}
