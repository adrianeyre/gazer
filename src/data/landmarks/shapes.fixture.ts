import { makeLandMap, type LandMap } from './land-map.ts'
import { unpackShapes } from './shape-format.ts'
import SHAPES from './shapes.bin?inline'

/** The shapes that the site has, for tests. */
export function readLandMap(): LandMap {
  const packed = atob(SHAPES.slice(SHAPES.indexOf(',') + 1))
  return makeLandMap(unpackShapes(Uint8Array.from(packed, (byte) => byte.charCodeAt(0)).buffer))
}
