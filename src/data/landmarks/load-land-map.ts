import { makeLandMap, type LandMap } from './land-map.ts'
import { unpackShapes } from './shape-format.ts'
import SHAPES_URL from './shapes.bin?url'

const TIMEOUT_MS = 30_000

let loaded: Promise<LandMap> | undefined

/** Gets the shapes and borders, which are downloaded once. After a failure, the next call tries again. */
export function loadLandMap(): Promise<LandMap> {
  loaded ??= download().catch((error: unknown) => {
    loaded = undefined
    throw error
  })
  return loaded
}

async function download(): Promise<LandMap> {
  const response = await fetch(SHAPES_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`The borders gave HTTP ${response.status}`)
  return makeLandMap(unpackShapes(await response.arrayBuffer()))
}
