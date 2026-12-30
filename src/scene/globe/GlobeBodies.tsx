import { useThree } from '@react-three/fiber'
import { createRef, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Group,
  Matrix4,
  Mesh,
  Quaternion,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  type Points,
  type Texture,
} from 'three'
import { findNorth, findSpin, SOLAR_BODIES } from '../../astro/orbits.ts'
import type { Vector } from '../../astro/sky-position.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { text } from '../../text/text.ts'
import { BODY_COLOURS } from '../body-colours.ts'
import { BackgroundStars } from '../detail/BackgroundStars.tsx'
import { surfaceUrls } from '../detail/detail-files.ts'
import { placeMovingLabels } from '../MovingLabels.tsx'
import { makeRings } from '../solar/rings.ts'
import { glowFragmentShader, vertexShader as plainVertexShader } from '../solar/solar-shaders.ts'
import { useObserverFrame } from '../useObserverFrame.ts'
import {
  ONLY_EARTH_FROM,
  BODIES_FROM,
  bodiesShown,
  findGlobeBodies,
  shrinkNear,
} from './globe-bodies.ts'
import { behindEarthFrom, pixelsPerUnit } from './globe-space.ts'

const GLOW = 2.4
const NORTH = new Vector3(0, 0, 1)

const vertexShader = /* glsl */ `
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    vNormal = normal;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 colour;
  uniform sampler2D surface;
  uniform float hasSurface;
  uniform vec3 sunlight;
  uniform float isSun;
  varying vec3 vNormal;
  varying vec2 vUv;
  void main() {
    vec3 look = mix(colour, texture2D(surface, vUv).rgb, hasSurface);
    float light = smoothstep(-0.12, 1.0, dot(normalize(vNormal), sunlight));
    // The night side is lighter than it should be, so that a planet can be found from any side.
    gl_FragColor = vec4(look * mix(mix(0.14, 1.15, light), 1.2, isSun), 1.0);
    #include <colorspace_fragment>
  }
`

const toVector = ({ x, y, z }: Vector) => new Vector3(x, y, z)

/** The Sun, the Moon, the planets and the stars round the globe, once the view is far enough away. */
export function GlobeBodies({ labels }: { labels: RefObject<HTMLDivElement | null> }) {
  const { camera, size, invalidate } = useThree()
  // Their pictures are not worth downloading for someone who never looks from so far away.
  const [isWanted, setIsWanted] = useState(
    () => useGlobeStore.getState().look.altitude > BODIES_FROM,
  )
  const stars = useRef<Points>(null)
  const glow = useRef<Mesh>(null)
  const rings = useMemo(() => makeRings(), [])
  const all = useRef<Group>(null)
  const parts = useMemo(
    () =>
      SOLAR_BODIES.filter((name) => name !== 'Earth').map((name) => ({
        name,
        mesh: createRef<Mesh>(),
        uniforms: {
          colour: { value: new Color(BODY_COLOURS[name]) },
          surface: { value: null as Texture | null },
          hasSurface: { value: 0 },
          sunlight: { value: new Vector3() },
          isSun: { value: name === 'Sun' ? 1 : 0 },
        },
      })),
    [],
  )
  const glowUniforms = useMemo(() => ({ colour: { value: new Color(BODY_COLOURS.Sun) } }), [])

  useEffect(
    () => useGlobeStore.subscribe(({ look }) => look.altitude > BODIES_FROM && setIsWanted(true)),
    [],
  )
  useEffect(() => {
    if (!isWanted) return undefined
    let isClosed = false
    const loaded: Texture[] = []
    async function load({ name, uniforms }: (typeof parts)[number]) {
      const texture = await new TextureLoader().loadAsync(surfaceUrls(name, 'small').first)
      if (isClosed) {
        texture.dispose()
        return
      }
      texture.colorSpace = SRGBColorSpace
      loaded.push(texture)
      uniforms.surface.value = texture
      uniforms.hasSurface.value = 1
      invalidate()
    }
    // Without its picture, each still has its colour.
    void Promise.allSettled(parts.map(load))
    return () => {
      isClosed = true
      for (const { uniforms } of parts) uniforms.hasSurface.value = 0
      loaded.forEach((texture) => texture.dispose())
    }
  }, [invalidate, isWanted, parts])

  useObserverFrame(({ time }) => {
    const { altitude } = useGlobeStore.getState().look
    const shown = bodiesShown(altitude)
    if (all.current) all.current.visible = shown > 0
    if (shown === 0) {
      if (labels.current) placeMovingLabels(labels.current, [], camera, size, [])
      return
    }
    const { north, meridian } = findSpin('Earth', time)
    const [up, front] = [toVector(north), toVector(meridian)]
    // From the axes of the Earth's orbit to those of the globe.
    const turn = new Matrix4().makeBasis(up.clone().cross(front), up, front).transpose()
    if (stars.current) {
      stars.current.position.copy(camera.position)
      // `BackgroundStars` has the ecliptic's Y, Z and X as X, Y and Z.
      stars.current.quaternion.setFromRotationMatrix(
        turn.clone().multiply(new Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)),
      )
    }

    const bodies = findGlobeBodies(time)
    const pixels = pixelsPerUnit(altitude, size)
    const isBehindEarth = behindEarthFrom(camera.position)
    const wanted = bodies.flatMap((body) => {
      const part = parts.find(({ name }) => name === body.name)
      const mesh = part?.mesh.current
      if (!part || !mesh) return []
      const { at, radius, name, sunlight } = body
      const scale = Math.max(1e-4, radius * shown * shrinkNear(body, camera.position))
      mesh.position.copy(at)
      mesh.scale.setScalar(scale)
      part.uniforms.sunlight.value.copy(sunlight)
      if (name === 'Sun' && glow.current) {
        glow.current.position.copy(at)
        glow.current.scale.setScalar(scale * GLOW)
        glow.current.quaternion.copy(camera.quaternion)
      }
      const ring = rings.find((one) => one.name === name)
      if (ring?.mesh.current) {
        ring.mesh.current.position.copy(at)
        ring.mesh.current.scale.setScalar(scale)
        const pole = toVector(findNorth(ring.name, time)).applyMatrix4(turn).normalize()
        ring.mesh.current.quaternion.copy(new Quaternion().setFromUnitVectors(NORTH, pole))
      }
      if (scale < radius * 0.6 || isBehindEarth(at)) return []
      const depth = camera.position.length() + at.dot(camera.position.clone().normalize()) * -1
      const clearance = (scale * pixels * altitude) / Math.max(1, depth)
      return [
        {
          object: { kind: 'body' as const, name },
          name: text.bodies[name],
          at,
          opacity: shown,
          clearance,
        },
      ]
    })
    const earth =
      altitude > ONLY_EARTH_FROM
        ? [
            {
              object: { kind: 'earth' as const },
              name: text.bodies.Earth,
              at: new Vector3(),
              opacity: 1,
              clearance: pixels,
            },
          ]
        : []
    if (labels.current) {
      const { labels: areLabelsOn } = useLayerStore.getState()
      const { selected } = useSelectionStore.getState()
      const kept = areLabelsOn
        ? [...earth, ...wanted]
        : wanted.filter(({ name }) => selected?.kind === 'body' && selected.name === name)
      placeMovingLabels(labels.current, kept, camera, size, [])
    }
  })

  return (
    <group ref={all} visible={false}>
      {isWanted && (
        <>
          <BackgroundStars points={stars} />
          {parts.map(({ name, mesh, uniforms }) => (
            <mesh key={name} ref={mesh} scale={1e-4}>
              <sphereGeometry args={[1, 48, 24]} />
              <shaderMaterial args={[{ uniforms, vertexShader, fragmentShader }]} />
            </mesh>
          ))}
          {rings.map(({ name, mesh, shape, uniforms, fragmentShader: look }) => (
            <mesh key={name} ref={mesh} renderOrder={1} scale={1e-4}>
              <ringGeometry args={shape} />
              <shaderMaterial
                args={[{ uniforms, vertexShader: plainVertexShader, fragmentShader: look }]}
                side={DoubleSide}
                transparent
                depthWrite={false}
              />
            </mesh>
          ))}
          <mesh ref={glow} renderOrder={2} scale={1e-4}>
            <planeGeometry args={[2, 2]} />
            <shaderMaterial
              args={[
                {
                  uniforms: glowUniforms,
                  vertexShader: plainVertexShader,
                  fragmentShader: glowFragmentShader,
                },
              ]}
              blending={AdditiveBlending}
              transparent
              depthWrite={false}
            />
          </mesh>
        </>
      )}
    </group>
  )
}
