import { Mesh, MeshStandardMaterial, Vector3, type Group } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { AircraftModel } from './aircraft-models.ts'
import { fitModel } from './load-model.ts'

const URLS = import.meta.glob<string>('../../data/detail/aircraft/*.glb', {
  query: '?url',
  import: 'default',
  eager: true,
})

/** Where an aircraft has its lights, in the model's own space. */
export interface Tips {
  left: Vector3
  right: Vector3
  tail: Vector3
}

export interface LoadedAircraft {
  model: Group
  tips: Tips
}

/** Loads an aircraft with its nose towards -Z, its middle at the centre and 1 to its furthest part. */
export async function loadAircraft(name: AircraftModel): Promise<LoadedAircraft> {
  const url = URLS[`../../data/detail/aircraft/${name}.glb`]
  if (!url) throw new Error(`There is no model of ${name}`)
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
  const model = fitModel(scene)
  model.updateMatrixWorld(true)
  scene.traverse((part) => {
    if (!(part instanceof Mesh)) return
    for (const material of [part.material].flat()) {
      if (!(material instanceof MeshStandardMaterial)) continue
      // Clean paint. What the models say about this comes from a time before such materials.
      material.roughness = 0.38
      material.metalness = 0.04
    }
  })
  return { model, tips: findTips(model) }
}

/** The ends of the wings, and the furthest point back. */
function findTips(model: Group): Tips {
  const tips = { left: new Vector3(), right: new Vector3(), tail: new Vector3() }
  const point = new Vector3()
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const places = part.geometry.getAttribute('position')
    for (let index = 0; index < places.count; index += 1) {
      point.fromBufferAttribute(places, index).applyMatrix4(part.matrixWorld)
      if (point.x < tips.left.x) tips.left.copy(point)
      if (point.x > tips.right.x) tips.right.copy(point)
      if (point.z > tips.tail.z) tips.tail.copy(point)
    }
  })
  return tips
}
