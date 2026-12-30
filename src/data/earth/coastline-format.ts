import type { Position } from '../../astro/place.ts'

export type Coastline = readonly Position[]

/** Points are kept to 0.01 degrees, which is about a kilometre. */
const STEPS_PER_DEGREE = 100

/**
 * Packs coastlines into 16-bit whole numbers, the lowest byte first: for each line, how many points it
 * has, then the longitude and latitude of each.
 */
export function packCoastlines(lines: readonly Coastline[]): Uint8Array {
  const values = lines.flatMap((line) => {
    const points = line
      .map(({ longitude, latitude }) => [
        Math.round(Math.min(180, Math.max(-180, longitude)) * STEPS_PER_DEGREE),
        Math.round(latitude * STEPS_PER_DEGREE),
      ])
      // Rounding makes some points the same as the one before.
      .filter((point, index, all) => index === 0 || point.join() !== all[index - 1]?.join())
    return points.length < 2 ? [] : [points.length, ...points.flat()]
  })
  const view = new DataView(new ArrayBuffer(values.length * 2))
  values.forEach((value, index) => {
    if (value < -32_768 || value > 32_767) throw new RangeError('A coastline is too long to pack')
    view.setInt16(index * 2, value, true)
  })
  return new Uint8Array(view.buffer)
}

/** Reads what `packCoastlines` made. Throws a RangeError if it is cut short. */
export function unpackCoastlines(buffer: ArrayBuffer): Coastline[] {
  const view = new DataView(buffer)
  let at = 0
  const next = () => {
    const value = view.getInt16(at, true)
    at += 2
    return value
  }
  const lines: Coastline[] = []
  while (at < buffer.byteLength) {
    lines.push(
      Array.from({ length: next() }, () => {
        const longitude = next() / STEPS_PER_DEGREE
        return { longitude, latitude: next() / STEPS_PER_DEGREE }
      }),
    )
  }
  return lines
}
