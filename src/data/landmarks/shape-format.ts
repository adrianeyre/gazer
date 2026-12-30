import type { ContinentId, LandmarkId } from './landmarks.ts'

/** Points are kept to 0.001 degrees, or about 100 metres, because Vatican City is so small. */
export const STEPS_PER_DEGREE = 1000

/** Longitude and latitude in turn, in degrees. */
export type Line = readonly number[]

/** A part of a land that is all in one continent. */
export interface Piece {
  land: LandmarkId
  continent: ContinentId
  /** Each ring is a list of lines, by number. `~number` is that line backwards. */
  rings: readonly (readonly number[])[]
}

/** The shapes of every land, with each line that two of them share kept once. */
export interface Shapes {
  lines: readonly Line[]
  /** The lines to draw as borders, by number. The rest are coasts. */
  borders: readonly number[]
  /** Those of the borders that are disputed. */
  disputed: readonly number[]
  pieces: readonly Piece[]
  /** Where to write the name of each Landmark: longitude, then latitude. */
  labels: Readonly<Record<LandmarkId, readonly [longitude: number, latitude: number]>>
}

/**
 * Packs shapes into a file: how long the JSON is, as 4 bytes with the lowest first, the JSON, which
 * has everything but the lines, and then the lines. Each line is how many points it has, and how far
 * each point is from the one before. A small number takes one byte, and a larger one takes more.
 */
export function packShapes({ lines, ...rest }: Shapes): Uint8Array {
  const json = new TextEncoder().encode(JSON.stringify(rest))
  const bytes: number[] = []
  const write = (value: number) => {
    let left = value
    while (left > 127) {
      bytes.push((left % 128) + 128)
      left = Math.floor(left / 128)
    }
    bytes.push(left)
  }
  for (const line of lines) {
    write(line.length / 2)
    const before = [0, 0]
    line.forEach((degrees, index) => {
      const value = Math.round(degrees * STEPS_PER_DEGREE)
      const step = value - (before[index % 2] ?? 0)
      before[index % 2] = value
      // Whole numbers above 0 only: 0, -1, 1, -2, 2 and so on.
      write(step < 0 ? -2 * step - 1 : 2 * step)
    })
  }
  const file = new Uint8Array(4 + json.length + bytes.length)
  new DataView(file.buffer).setUint32(0, json.length, true)
  file.set(json, 4)
  file.set(bytes, 4 + json.length)
  return file
}

/** Reads what `packShapes` made. Throws if it is cut short. */
export function unpackShapes(buffer: ArrayBuffer): Shapes {
  const start = 4 + new DataView(buffer).getUint32(0, true)
  const json = new TextDecoder().decode(new Uint8Array(buffer, 4, start - 4))
  // Only `packShapes` writes this.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const rest = JSON.parse(json) as Omit<Shapes, 'lines'>
  const bytes = new Uint8Array(buffer, start)
  let at = 0
  const read = () => {
    let value = 0
    for (let scale = 1; ; scale *= 128) {
      const byte = bytes[at]
      if (byte === undefined) throw new RangeError('The shapes are cut short')
      at += 1
      value += (byte % 128) * scale
      if (byte < 128) return value
    }
  }
  const lines: number[][] = []
  while (at < bytes.length) {
    const before = [0, 0]
    lines.push(
      Array.from({ length: read() * 2 }, (_, index) => {
        const value = read()
        const now = (before[index % 2] ?? 0) + (value % 2 === 1 ? -(value + 1) / 2 : value / 2)
        before[index % 2] = now
        return now / STEPS_PER_DEGREE
      }),
    )
  }
  return { ...rest, lines }
}
