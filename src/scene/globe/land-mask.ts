import { CanvasTexture, LinearFilter, Vector4, type Texture } from 'three'
import type { LandShape } from '../../data/landmarks/land-map.ts'

/** The picture is at most this wide and half as high, which every graphics card can hold. */
const WIDEST = 2048
/** Finer than the shapes themselves would be a waste. */
const PIXELS_PER_DEGREE = 200

/** A picture of where a land is, which the shader of the Earth lights up. */
export interface LandMask {
  texture: Texture
  /** The part of the Earth it covers, in degrees: its west, its south, its width and its height. */
  box: Vector4
}

/** The part of the Earth that holds these rings, in degrees. Its east can be over 180. */
export function boxAroundRings(rings: LandShape['rings']) {
  const boxOf = (isMoved: boolean) => {
    const all = rings.map(({ bounds: { west, east, south, north } }) => {
      const move = isMoved && west + east < 0 ? 360 : 0
      return { west: west + move, east: east + move, south, north }
    })
    return {
      west: Math.min(...all.map(({ west }) => west)),
      east: Math.max(...all.map(({ east }) => east)),
      south: Math.min(...all.map(({ south }) => south)),
      north: Math.max(...all.map(({ north }) => north)),
    }
  }
  // A land on both sides of the 180 degree line is narrower if it is measured across it.
  const [plain, moved] = [boxOf(false), boxOf(true)]
  return moved.east - moved.west < plain.east - plain.west ? moved : plain
}

/** Draws the mask of a land, or gives back null where nothing can be drawn. */
export function makeLandMask({ rings }: Pick<LandShape, 'rings'>): LandMask | null {
  const { west, east, south, north } = boxAroundRings(rings)
  if (!(east > west && north > south)) return null
  const canvas = document.createElement('canvas')
  const scale = Math.min(PIXELS_PER_DEGREE, WIDEST / (east - west), WIDEST / 2 / (north - south))
  // An empty edge, so that the last pixels are not smeared over the rest of the Earth.
  const edge = 2 / scale
  const [width, height] = [east - west + 2 * edge, north - south + 2 * edge]
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const context = canvas.getContext('2d')
  if (!context) return null
  context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0)
  context.fillStyle = '#ffffff'
  context.beginPath()
  for (const { line, bounds } of rings) {
    const move = bounds.west + edge < west || bounds.east + 360 <= east + edge ? 360 : 0
    for (let index = 0; index < line.length; index += 2) {
      const x = (line[index] ?? 0) + move - west + edge
      const y = north + edge - (line[index + 1] ?? 0)
      if (index === 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    }
    context.closePath()
  }
  // Holes, and lands that come in several parts, are the same here as in `isIn`.
  context.fill('evenodd')
  const texture = new CanvasTexture(canvas)
  texture.generateMipmaps = false
  texture.minFilter = LinearFilter
  return { texture, box: new Vector4(west - edge, south - edge, width, height) }
}
