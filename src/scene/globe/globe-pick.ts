import { PerspectiveCamera, Vector3 } from 'three'
import { isSatelliteShown, type Layers } from '../../store/layer-store.ts'
import { collectCandidates, REACH, type Candidate, type Point } from '../pick.ts'
import { vectorToScreen } from '../scene-space.ts'
import { toSkyObject } from '../sky-aircraft.ts'
import {
  coveragePixels,
  globeAircraftPixels,
  globeMarkOf,
  type GlobeAircraft,
  type GlobeSatellite,
} from './globe-objects.ts'
import { bodiesShown, ONLY_EARTH_FROM, shrinkNear, type GlobeBody } from './globe-bodies.ts'
import { behindEarthFrom, pixelsPerUnit, pointGlobeCamera, type GlobeLook } from './globe-space.ts'

export interface GlobePickView {
  look: GlobeLook
  size: { width: number; height: number }
  layers: Layers
  aircraft: readonly GlobeAircraft[]
  satellites: readonly GlobeSatellite[]
  /** The Sun, the Moon and the planets, from far enough away. */
  bodies?: readonly GlobeBody[]
}

/** The aircraft and satellites drawn within reach of a tap. */
export function findNearOnGlobe(tap: Point, view: GlobePickView, reach = REACH): Candidate[] {
  const { look, size, layers, aircraft, satellites, bodies = [] } = view
  const camera = new PerspectiveCamera()
  pointGlobeCamera(camera, look, size)
  const { found, consider } = collectCandidates(tap, reach)
  const isBehindEarth = behindEarthFrom(camera.position)
  const areaPixels = coveragePixels(pixelsPerUnit(look.altitude, size))

  const isFar = look.altitude > ONLY_EARTH_FROM

  for (const one of layers.aircraft && !isFar ? aircraft : []) {
    if (isBehindEarth(one.at)) continue
    const radius = globeAircraftPixels(one, areaPixels) / 2
    consider(toSkyObject(one.aircraft), vectorToScreen(one.at, camera, size), radius)
  }
  for (const { satellite, at } of isFar ? [] : satellites) {
    if (!isSatelliteShown(satellite, layers) || isBehindEarth(at)) continue
    const { catalogueNumber } = satellite
    const radius = globeMarkOf(satellite).pixels / 2
    consider({ kind: 'satellite', catalogueNumber }, vectorToScreen(at, camera, size), radius)
  }
  for (const body of bodiesShown(look.altitude) > 0.5 ? bodies : []) {
    const { name, at } = body
    if (isBehindEarth(at) || shrinkNear(body, camera.position) < 0.5) continue
    const depth = -at.clone().applyMatrix4(camera.matrixWorldInverse).z
    const pixels = (pixelsPerUnit(look.altitude, size) * look.altitude) / depth
    consider({ kind: 'body', name }, vectorToScreen(at, camera, size), body.radius * pixels)
  }
  if (isFar)
    consider(
      { kind: 'earth' },
      vectorToScreen(new Vector3(), camera, size),
      pixelsPerUnit(look.altitude, size),
    )
  return found
}
