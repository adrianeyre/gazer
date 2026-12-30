import { Box3, Group, Mesh, MeshStandardMaterial, Sphere, Vector3, type Object3D } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import ISS_LARGE_URL from '../../data/detail/iss-large.glb?url'
import ISS_URL from '../../data/detail/iss.glb?url'
import AQUA_URL from '../../data/detail/sat-aqua.glb?url'
import AURA_URL from '../../data/detail/sat-aura.glb?url'
import CUBESAT_URL from '../../data/detail/sat-cubesat.glb?url'
import CYGNSS_URL from '../../data/detail/sat-cygnss.glb?url'
import FERMI_URL from '../../data/detail/sat-fermi.glb?url'
import GOES_URL from '../../data/detail/sat-goes.glb?url'
import GPM_URL from '../../data/detail/sat-gpm.glb?url'
import HUBBLE_URL from '../../data/detail/sat-hubble.glb?url'
import LANDSAT_URL from '../../data/detail/sat-landsat8.glb?url'
import NPP_URL from '../../data/detail/sat-npp.glb?url'
import SENTINEL_URL from '../../data/detail/sat-sentinel6.glb?url'
import SSL_URL from '../../data/detail/sat-ssl1300.glb?url'
import TDRS_URL from '../../data/detail/sat-tdrs.glb?url'
import { buildSatellite } from './build-satellite.ts'
import type { BuiltModel, SatelliteModel, ScannedModel } from './satellite-models.ts'

const URLS: Readonly<Record<ScannedModel, string>> = {
  iss: ISS_URL,
  hubble: HUBBLE_URL,
  aqua: AQUA_URL,
  aura: AURA_URL,
  cubesat: CUBESAT_URL,
  cygnss: CYGNSS_URL,
  fermi: FERMI_URL,
  goes: GOES_URL,
  gpm: GPM_URL,
  landsat8: LANDSAT_URL,
  npp: NPP_URL,
  sentinel6: SENTINEL_URL,
  ssl1300: SSL_URL,
  tdrs: TDRS_URL,
}

const isScanned = (model: SatelliteModel): model is ScannedModel => model in URLS

/**
 * Loads or builds a satellite, with its middle at the centre and 1 from there to its furthest part. It
 * is apart from the rest, so that its loader is downloaded only when it is needed.
 */
export async function loadModel(model: SatelliteModel, isLarge: boolean): Promise<Group> {
  const made = isScanned(model)
    ? await loadScanned(model, isLarge)
    : buildSatellite(model satisfies BuiltModel)
  return fitModel(made)
}

async function loadScanned(model: ScannedModel, isLarge: boolean): Promise<Object3D> {
  const url = model === 'iss' && isLarge ? ISS_LARGE_URL : URLS[model]
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
  return scene
}

/** Puts a model in a group of its own, centred and scaled, and lets its parts shade each other. */
export function fitModel(model: Object3D): Group {
  model.updateMatrixWorld(true)
  const box = new Box3().setFromObject(model)
  const centre = box.getCenter(new Vector3())
  // A box that holds it reaches further than the model does, so measure its corners' own points.
  const reach = furthestFrom(model, centre) || box.getBoundingSphere(new Sphere()).radius || 1
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return
    part.castShadow = true
    part.receiveShadow = true
    for (const material of [part.material].flat()) {
      if (!(material instanceof MeshStandardMaterial)) continue
      if (material.map) material.map.anisotropy = 8
    }
  })
  const group = new Group()
  group.add(model)
  model.position.sub(centre)
  group.scale.setScalar(1 / reach)
  return group
}

/** Looks at a few thousand points of each part at most, which is close enough. */
const MOST_POINTS = 2000

function furthestFrom(model: Object3D, centre: Vector3): number {
  let furthest = 0
  const point = new Vector3()
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const places = part.geometry.getAttribute('position')
    const step = Math.max(1, Math.floor(places.count / MOST_POINTS))
    for (let index = 0; index < places.count; index += step) {
      point.fromBufferAttribute(places, index).applyMatrix4(part.matrixWorld)
      furthest = Math.max(furthest, point.distanceTo(centre))
    }
  })
  return furthest
}
