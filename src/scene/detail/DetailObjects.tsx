import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  PCFShadowMap,
  type AmbientLight,
  type DirectionalLight,
  type Group,
  type Mesh,
  type Points,
} from 'three'
import { ISS } from '../../store/detail-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { solarBodyOf } from '../solar/solar-model.ts'
import { useObserverFrame } from '../useObserverFrame.ts'
import { BackgroundStars } from './BackgroundStars.tsx'
import { BodyModel, lightBody, makeUniforms, showPictures } from './BodyModel.tsx'
import { chooseTier, readDevice } from './detail-files.ts'
import { findDetailScene, type SpaceObject } from './detail-scene.ts'
import { makeEnvironment } from './environment.ts'
import { chooseModel } from './satellite-models.ts'
import { SatelliteModel } from './SatelliteModel.tsx'
import { useDetailAssets, type DetailAssets } from './useDetailAssets.ts'

/** How far below the camera the middle of the Earth is, behind a satellite. The camera sees to 400. */
const GROUND_DISTANCE = 180

interface Props {
  object: SpaceObject
  onStatus: (status: DetailAssets['status']) => void
}

/** One object close up, lit from where the Sun really is, with the real stars behind it. */
export function DetailObjects({ object, onStatus }: Props) {
  const { camera, gl, invalidate, scene: view } = useThree()
  const isPerformanceMode = useSettingsStore((state) => state.performanceMode)
  const tier = chooseTier(readDevice(gl.capabilities.maxTextureSize, isPerformanceMode))
  const isSatellite = object.kind === 'satellite'
  const choice = useSatelliteStore(({ satellites }) => {
    if (object.kind !== 'satellite') return null
    // There is no need to wait for its orbit to know what this one looks like.
    if (object.catalogueNumber === ISS.catalogueNumber) return 'iss'
    const { name = '', kind = 'otherSatellites' } = satellites.get(object.catalogueNumber) ?? {}
    // Only the name of a model, so that new data for the same satellite does not load it again.
    return chooseModel(name, kind).model
  })
  // Behind a satellite is the Earth.
  const globe = solarBodyOf(object) ?? 'Earth'
  const assets = useDetailAssets(globe, choice, tier)
  const { model, status } = assets
  const uniforms = useMemo(() => makeUniforms(globe, isSatellite), [globe, isSatellite])
  const stars = useRef<Points>(null)
  const group = useRef<Group>(null)
  const glow = useRef<Mesh>(null)
  const sunlight = useRef<DirectionalLight>(null)
  const ambient = useRef<AmbientLight>(null)

  useEffect(() => onStatus(status), [onStatus, status])
  // A satellite turns as it goes round, and the worker says where it is.
  useEffect(() => useSatelliteStore.subscribe(() => invalidate()), [invalidate])
  useEffect(() => {
    showPictures(uniforms, assets)
    invalidate()
  }, [assets, invalidate, uniforms])
  useEffect(() => {
    if (!isSatellite) return undefined
    const { texture, release } = makeEnvironment(gl)
    /* oxlint-disable react/immutability -- this is how a scene is told what is around it */
    view.environment = texture
    gl.shadowMap.enabled = !isPerformanceMode
    gl.shadowMap.type = PCFShadowMap
    /* oxlint-enable react/immutability */
    invalidate()
    return () => {
      view.environment = null
      release()
    }
  }, [gl, invalidate, isPerformanceMode, isSatellite, view])

  useObserverFrame(({ place, time }) => {
    const scene = findDetailScene(object, place, time)
    stars.current?.quaternion.copy(scene.stars)
    stars.current?.position.copy(camera.position)
    glow.current?.quaternion.copy(camera.quaternion)
    if (group.current) {
      const { ground } = scene
      group.current.visible = !isSatellite || ground !== null
      group.current.quaternion.copy(ground?.turn ?? scene.turn)
      if (ground) {
        // It is too far away for the camera to come any nearer, so it goes along with it.
        group.current.position.copy(camera.position)
        group.current.position.y -= GROUND_DISTANCE
        group.current.scale.setScalar(GROUND_DISTANCE * ground.radius)
      }
      lightBody(uniforms, scene, camera.position)
    }
    // In the Earth's shadow there is almost no light, but then there would be nothing to look at.
    if (sunlight.current) {
      sunlight.current.position.copy(scene.sunlight).multiplyScalar(10)
      sunlight.current.intensity = scene.isSunlit ? 2.7 : 0.35
    }
    if (ambient.current) ambient.current.intensity = scene.isSunlit ? 0.12 : 0.55
    // oxlint-disable-next-line react/immutability -- see above
    view.environmentIntensity = scene.isSunlit ? 0.75 : 0.45
  })

  return (
    <>
      <BackgroundStars points={stars} />
      <BodyModel
        key={globe}
        name={globe}
        uniforms={uniforms}
        group={group}
        glow={glow}
        isBackdrop={isSatellite}
      />
      {isSatellite && <SatelliteModel model={model} sunlight={sunlight} ambient={ambient} />}
    </>
  )
}
