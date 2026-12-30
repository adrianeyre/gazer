import { placeToGlobe, upAt } from './globe-space.ts'

/**
 * The surface of the Earth as a grid of points, with where each is on a map that has 180 degrees west
 * at its left edge. Each point is at its true latitude, although the Earth is not a perfect ball.
 */
export function makeEarthShape(columns: number, rows: number) {
  const positions: number[] = []
  const normals: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const place = {
        latitude: 90 - (row / rows) * 180,
        longitude: (column / columns) * 360 - 180,
        heightKm: 0,
      }
      positions.push(...placeToGlobe(place).toArray())
      normals.push(...upAt(place).toArray())
      uvs.push(column / columns, 1 - row / rows)
      if (row === rows || column === columns) continue
      const corner = row * (columns + 1) + column
      const below = corner + columns + 1
      indices.push(corner, below, corner + 1, below, below + 1, corner + 1)
    }
  }
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    uvs: new Float32Array(uvs),
    indices: new Uint16Array(indices),
  }
}
