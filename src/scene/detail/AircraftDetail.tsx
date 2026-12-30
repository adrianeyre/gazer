import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AdditiveBlending,
  BackSide,
  Color,
  MathUtils,
  Mesh,
  PCFShadowMap,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type AmbientLight,
  type DirectionalLight,
  type Group,
  type Points,
} from 'three'
import type { SkyDirection } from '../../astro/sky-position.ts'
import type { Aircraft } from '../../data/aircraft/aircraft.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import type { DetailObject } from '../../store/detail-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { toScene } from '../scene-space.ts'
import { skyColours } from '../sky-colours.ts'
import { useObserverFrame } from '../useObserverFrame.ts'
import { chooseAircraft, type AircraftModel } from './aircraft-models.ts'
import { attitudeOf, findDetailAircraft } from './aircraft-scene.ts'
import type { LoadedAircraft, Tips } from './load-aircraft.ts'
import { releaseModel, type DetailAssets } from './useDetailAssets.ts'

const SKY_DISTANCE = 300
/** How sharp its own shadows are, in pixels across all of it. */
const SHADOW_SIZE = 2048
/** Its lights are plain to see once the Sun is lower than this, in degrees. */
const LIGHTS_ON_BELOW = 2
const KM_PER_FOOT = 0.0003048

const vertexShader = /* glsl */ `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/** The sky as it is at this hour, with the Sun in it, and a floor of cloud or the ground below. */
const fragmentShader = /* glsl */ `
  varying vec3 vWay;
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 glow;
  uniform vec3 ground;
  uniform vec3 sun;
  uniform float daylight;
  uniform float height;
  uniform vec2 drift;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 part = fract(p);
    part = part * part * (3.0 - 2.0 * part);
    return mix(
      mix(hash(cell), hash(cell + vec2(1.0, 0.0)), part.x),
      mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), part.x),
      part.y);
  }
  float clouds(vec2 p) {
    float sum = 0.0;
    float size = 0.5;
    for (int index = 0; index < 6; index++) {
      sum += noise(p) * size;
      p = mat2(1.6, 1.2, -1.2, 1.6) * p;
      size *= 0.5;
    }
    return sum;
  }

  void main() {
    vec3 way = normalize(vWay);
    float up = max(way.y, 0.0);
    vec3 flatSun = normalize(vec3(sun.x, 0.0, sun.z) + vec3(1e-4, 0.0, 0.0));
    float nearSun = 0.5 + 0.5 * dot(way, flatSun);
    vec3 sky = mix(horizon, zenith, pow(up, 0.5));
    vec3 warm = glow * nearSun * nearSun * nearSun;
    sky += warm * exp(-6.0 * up);
    float toSun = max(dot(way, sun), 0.0);
    float isUp = smoothstep(-0.06, 0.02, sun.y);
    sky += (vec3(1.0, 0.93, 0.8) * pow(toSun, 1800.0) * 3.0 + vec3(1.0, 0.85, 0.6) * pow(toSun, 60.0) * 0.22) * isUp;

    if (way.y < 0.0) {
      vec2 at = way.xz / max(-way.y, 0.004) * height * 0.16 + drift;
      // Far off, the clouds are smaller than a pixel, and would only flicker.
      float far = exp(way.y * 16.0);
      float cover = clouds(at);
      float cloud = smoothstep(0.42, 0.68, cover);
      // The side of a cloud towards the Sun is brighter.
      float side = clamp((cover - clouds(at + flatSun.xz * 0.12)) * 3.0 + 0.6, 0.0, 1.0);
      vec3 land = ground * mix(0.7, 1.25, noise(at * 2.7)) + horizon * 0.16;
      vec3 white = mix(horizon * 0.75, vec3(1.0, 0.98, 0.95) * daylight + horizon * 0.25, side) + warm * 0.35;
      vec3 floorColour = mix(land, white, cloud * smoothstep(0.8, 2.5, height));
      sky = mix(floorColour, horizon + warm, far);
    }
    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
  }
`

const makeUniforms = () => ({
  zenith: { value: new Color() },
  horizon: { value: new Color() },
  glow: { value: new Color() },
  ground: { value: new Color() },
  sun: { value: new Vector3(0, 1, 0) },
  daylight: { value: 1 },
  /** In kilometres. */
  height: { value: 10 },
  drift: { value: { x: 0, y: 0 } },
})

type Uniforms = ReturnType<typeof makeUniforms>

/** From 0 at night to 1 by day. */
const daylightAt = ({ elevation }: SkyDirection) => MathUtils.smoothstep(elevation, -6, 12)

function lightSky(uniforms: Uniforms, sun: SkyDirection, aircraft: Aircraft | null) {
  const colours = skyColours(sun.elevation)
  uniforms.zenith.value.copy(colours.zenith)
  uniforms.horizon.value.copy(colours.horizon)
  uniforms.glow.value.copy(colours.glow)
  uniforms.ground.value.copy(colours.ground)
  uniforms.sun.value.copy(toScene(sun))
  uniforms.daylight.value = MathUtils.lerp(0.05, 1, daylightAt(sun))
  const feet = aircraft?.geometricAltitudeFeet ?? aircraft?.barometricAltitudeFeet ?? 33_000
  uniforms.height.value = MathUtils.clamp(feet * KM_PER_FOOT, 0.3, 14)
  // Somewhere else, the clouds are not the same.
  uniforms.drift.value = {
    x: (aircraft?.longitude ?? 0) * 40,
    y: (aircraft?.latitude ?? 0) * -60,
  }
}

interface Props {
  object: Extract<DetailObject, { kind: 'aircraft' }>
  onStatus: (status: DetailAssets['status']) => void
}

/** An aircraft close up in the air, flying the way it really does, lit as it is at this hour. */
export function AircraftDetail({ object, onStatus }: Props) {
  const { camera, gl, invalidate, scene: view } = useThree()
  const isPerformanceMode = useSettingsStore((state) => state.performanceMode)
  const name = useAircraftStore((state) => {
    const aircraft = findDetailAircraft(object.id, state.tracks)
    return aircraft ? chooseAircraft(aircraft).model : null
  })
  const loaded = useAircraftModel(name, onStatus)
  const uniforms = useMemo(() => makeUniforms(), [])
  const sky = useRef<Mesh>(null)
  const plane = useRef<Group>(null)
  const sunlight = useRef<DirectionalLight>(null)
  const ambient = useRef<AmbientLight>(null)
  const lights = useRef<Points>(null)
  /** The Sun's elevation that the reflections were made for. */
  const reflected = useRef<number | null>(null)
  const release = useRef<(() => void) | null>(null)

  useEffect(() => useAircraftStore.subscribe(() => invalidate()), [invalidate])
  // The model is a reason to draw, though this does not use it.
  // oxlint-disable-next-line react/exhaustive-effect-dependencies
  useEffect(() => invalidate(), [invalidate, loaded])
  useEffect(() => {
    /* oxlint-disable react/immutability -- this is how a scene is told what is around it */
    gl.shadowMap.enabled = !isPerformanceMode
    gl.shadowMap.type = PCFShadowMap
    return () => {
      view.environment = null
      release.current?.()
      release.current = null
      reflected.current = null
    }
    /* oxlint-enable react/immutability */
  }, [gl, isPerformanceMode, view])

  useObserverFrame(({ sun }) => {
    const aircraft = findDetailAircraft(object.id)
    const { heading, pitch } = attitudeOf(aircraft)
    const towardsSun = toScene(sun)
    const day = daylightAt(sun)
    lightSky(uniforms, sun, aircraft)
    sky.current?.position.copy(camera.position)
    plane.current?.rotation.set(MathUtils.degToRad(pitch), MathUtils.degToRad(-heading), 0, 'YXZ')

    if (sunlight.current) {
      // At night, a little light from above, or there would be nothing to look at.
      const from = sun.elevation > -4 ? towardsSun.clone() : new Vector3(-0.4, 0.8, 0.45)
      from.y = Math.max(from.y, 0.06)
      sunlight.current.position.copy(from.normalize()).multiplyScalar(10)
      sunlight.current.intensity = MathUtils.lerp(1.3, 3, day)
      // Low in the sky, the Sun is redder.
      const low = 1 - MathUtils.smoothstep(sun.elevation, 0, 18)
      sunlight.current.color.setRGB(1, 1 - low * 0.28 * day, 1 - low * 0.5 * day)
      if (day < 0.05) sunlight.current.color.set('#a9bfff')
    }
    if (ambient.current) ambient.current.intensity = MathUtils.lerp(0.4, 0.3, day)
    // oxlint-disable-next-line react/immutability -- see above
    view.environmentIntensity = MathUtils.lerp(2.4, 0.95, day)
    if (lights.current) lights.current.visible = sun.elevation < LIGHTS_ON_BELOW

    // What the paint reflects changes slowly, and making it again takes a moment.
    if (reflected.current === null || Math.abs(reflected.current - sun.elevation) > 3) {
      reflected.current = sun.elevation
      const material = new ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        side: BackSide,
      })
      const geometry = new SphereGeometry(10, 32, 24)
      const generator = new PMREMGenerator(gl)
      const target = generator.fromScene(new Scene().add(new Mesh(geometry, material)), 0.02)
      generator.dispose()
      material.dispose()
      geometry.dispose()
      release.current?.()
      release.current = () => target.dispose()
      // oxlint-disable-next-line react/immutability -- see above
      view.environment = target.texture
    }
  })

  return (
    <>
      <mesh ref={sky} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[SKY_DISTANCE, 48, 32]} />
        <shaderMaterial
          args={[{ uniforms, vertexShader, fragmentShader }]}
          side={BackSide}
          depthWrite={false}
        />
      </mesh>
      <directionalLight
        ref={sunlight}
        castShadow
        shadow-mapSize={[SHADOW_SIZE, SHADOW_SIZE]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.004}
      >
        <orthographicCamera attach="shadow-camera" args={[-1.05, 1.05, 1.05, -1.05, 8, 12]} />
      </directionalLight>
      <ambientLight ref={ambient} />
      <group ref={plane}>
        {loaded && <primitive object={loaded.model} />}
        {loaded && <Lights points={lights} tips={loaded.tips} />}
      </group>
    </>
  )
}

/** Red on the left wing, green on the right and white at the tail, as the law asks at night. */
function Lights({ points, tips }: { points: { current: Points | null }; tips: Tips }) {
  const places = useMemo(
    () => new Float32Array([tips.left, tips.right, tips.tail].flatMap((tip) => tip.toArray())),
    [tips],
  )
  return (
    <points ref={points} visible={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[places, 3]} />
        <bufferAttribute
          attach="attributes-colour"
          args={[new Float32Array([1, 0.08, 0.05, 0.05, 1, 0.35, 1, 1, 1]), 3]}
        />
      </bufferGeometry>
      <shaderMaterial
        args={[
          {
            vertexShader: /* glsl */ `
              attribute vec3 colour;
              varying vec3 vColour;
              void main() {
                vColour = colour;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                gl_PointSize = clamp(90.0 / gl_Position.w, 14.0, 90.0);
              }
            `,
            fragmentShader: /* glsl */ `
              varying vec3 vColour;
              void main() {
                float away = length(gl_PointCoord - 0.5) * 2.0;
                float shine = pow(max(1.0 - away, 0.0), 3.0);
                gl_FragColor = vec4(mix(vColour, vec3(1.0), smoothstep(0.75, 1.0, 1.0 - away)) * shine, 1.0);
                #include <colorspace_fragment>
              }
            `,
          },
        ]}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  )
}

/** Loads a model when it is needed, and lets go of it afterwards. */
function useAircraftModel(
  name: AircraftModel | null,
  onStatus: (status: DetailAssets['status']) => void,
): LoadedAircraft | null {
  const [loaded, setLoaded] = useState<LoadedAircraft | null>(null)
  useEffect(() => {
    onStatus('loading')
    if (!name) return undefined
    let isClosed = false
    let release = () => {}
    async function load(wanted: AircraftModel) {
      const { loadAircraft } = await import('./load-aircraft.ts')
      const found = await loadAircraft(wanted)
      release = () => releaseModel(found.model)
      if (isClosed) {
        release()
        return
      }
      setLoaded(found)
      onStatus('ready')
    }
    load(name).catch(() => {
      if (!isClosed) onStatus('failed')
    })
    return () => {
      isClosed = true
      setLoaded(null)
      release()
    }
  }, [name, onStatus])
  return loaded
}
