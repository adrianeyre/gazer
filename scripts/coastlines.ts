import { packCoastlines, type Coastline } from '../src/data/earth/coastline-format.ts'

/** Turns Natural Earth's coastlines, as GeoJSON, into the compact file that the site loads. */
export function convertCoastlines(geoJson: string): Uint8Array {
  const lines = readFeatures(JSON.parse(geoJson)).flatMap(readLines)
  if (lines.length === 0) throw new Error('There are no coastlines in the file')
  return packCoastlines(lines)
}

function readFeatures(value: unknown): unknown[] {
  if (typeof value !== 'object' || value === null || !('features' in value)) return []
  return Array.isArray(value.features) ? value.features : []
}

function readLines(feature: unknown): Coastline[] {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- every part is checked below
  const { geometry } = feature as { geometry?: { type?: string; coordinates?: unknown } }
  const { type, coordinates } = geometry ?? {}
  const lines = type === 'LineString' ? [coordinates] : coordinates
  if ((type !== 'LineString' && type !== 'MultiLineString') || !Array.isArray(lines)) {
    throw new Error(`A coastline cannot be a ${type}`)
  }
  return lines.map((line: unknown) => {
    if (!Array.isArray(line)) throw new Error('A coastline has no points')
    return line.map((point: unknown) => {
      const [longitude, latitude] = Array.isArray(point) ? point.map(Number) : []
      if (!(Math.abs(longitude ?? NaN) <= 180.01 && Math.abs(latitude ?? NaN) <= 90)) {
        throw new Error(`A point is not on the Earth: ${JSON.stringify(point)}`)
      }
      return { longitude: longitude ?? NaN, latitude: latitude ?? NaN }
    })
  })
}
