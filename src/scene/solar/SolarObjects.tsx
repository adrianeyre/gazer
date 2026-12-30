import { useThree } from '@react-three/fiber'
import { createRef, useEffect, useMemo, type RefObject } from 'react'
import { AdditiveBlending, Color, DoubleSide, PerspectiveCamera, Vector3, type Mesh } from 'three'
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { findNorth, SOLAR_BODIES } from '../../astro/orbits.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useSolarStore } from '../../store/solar-store.ts'
import { BODY_COLOURS } from '../body-colours.ts'
import { drawLine, ThickLine } from '../globe/ThickLine.tsx'
import { useObserverFrame } from '../useObserverFrame.ts'
import { measureBodies, seeBodies } from './solar-camera.ts'
import { findModel, solarBodyOf } from './solar-model.ts'
import { makeRings } from './rings.ts'
import { glowFragmentShader, vertexShader } from './solar-shaders.ts'
import { placeSolarLabels } from './SolarLabels.tsx'

/** How far the Sun's glow reaches, in its radius. */
const GLOW = 2.6
const bodyFragmentShader = /* glsl */ `
  uniform vec3 colour;
  uniform vec3 sunlight;
  uniform float isSun;
  varying vec3 vNormal;

  void main() {
    float light = smoothstep(-0.12, 1.0, dot(normalize(vNormal), sunlight));
    // The night side is lighter than it should be, so that a planet can be found from any side.
    gl_FragColor = vec4(colour * mix(mix(0.12, 1.0, light), 1.0, isSun), 1.0);
    #include <colorspace_fragment>
  }
`

const NORTH = new Vector3(0, 0, 1)

/** The Sun, the Moon and the planets, and their orbits. */
export function SolarObjects({ labels }: { labels: RefObject<HTMLDivElement | null> }) {
  const { camera, size, invalidate } = useThree()
  const glow = useMemo(() => createRef<Mesh>(), [])
  const rings = useMemo(() => makeRings(), [])
  const parts = useMemo(
    () =>
      SOLAR_BODIES.map((name) => ({
        name,
        mesh: createRef<Mesh>(),
        line: createRef<LineSegments2>(),
        // Dimmer than the planet, so that it stands out from its own line.
        lineColour: `#${new Color(BODY_COLOURS[name]).multiplyScalar(0.3).getHexString()}`,
        uniforms: {
          colour: { value: new Color(BODY_COLOURS[name]) },
          sunlight: { value: new Vector3() },
          isSun: { value: name === 'Sun' ? 1 : 0 },
        },
      })),
    [],
  )
  const glowUniforms = useMemo(() => ({ colour: { value: new Color(BODY_COLOURS.Sun) } }), [])

  useEffect(() => {
    const redraw = () => invalidate()
    const stops = [useSelectionStore.subscribe(redraw), useLayerStore.subscribe(redraw)]
    return () => stops.forEach((stop) => stop())
  }, [invalidate])

  useObserverFrame(({ time }) => {
    if (!(camera instanceof PerspectiveCamera)) return
    const { focus, offset, amount } = useSolarStore.getState()
    const model = findModel(time, amount)
    const middle = model[focus].at.clone().add(offset)
    const bodies = measureBodies(model, middle, amount, camera, size)

    for (const { name, mesh, line, uniforms } of parts) {
      const body = bodies.find((one) => one.name === name)
      if (!body || !mesh.current) continue
      mesh.current.position.copy(body.at)
      mesh.current.scale.setScalar(body.radius)
      uniforms.sunlight.value.copy(model[name].at).negate().normalize()
      if (line.current) {
        drawLine(
          line.current,
          model[name].path.map((point) => point.clone().sub(middle)),
        )
      }
      if (name === 'Sun' && glow.current) {
        glow.current.position.copy(body.at)
        glow.current.scale.setScalar(body.radius * GLOW)
        glow.current.quaternion.copy(camera.quaternion)
      }
      const ring = rings.find((one) => one.name === name)
      if (ring?.mesh.current) {
        const { x, y, z } = findNorth(ring.name, time)
        ring.mesh.current.position.copy(body.at)
        ring.mesh.current.scale.setScalar(body.radius)
        ring.mesh.current.quaternion.setFromUnitVectors(NORTH, new Vector3(y, z, x).normalize())
      }
    }

    if (labels.current) {
      const { selected } = useSelectionStore.getState()
      placeSolarLabels(
        labels.current,
        seeBodies(bodies, camera, size),
        useLayerStore.getState().labels,
        selected && solarBodyOf(selected),
      )
    }
  })

  return (
    <>
      {parts.map(({ name, mesh, line, lineColour, uniforms }) => (
        <group key={name}>
          <mesh ref={mesh}>
            <sphereGeometry args={[1, 64, 32]} />
            <shaderMaterial
              args={[{ uniforms, vertexShader, fragmentShader: bodyFragmentShader }]}
            />
          </mesh>
          {name !== 'Sun' && <ThickLine line={line} colour={lineColour} width={1.5} />}
        </group>
      ))}
      {rings.map(({ name, mesh, shape, uniforms, fragmentShader }) => (
        <mesh key={name} ref={mesh} renderOrder={1}>
          <ringGeometry args={shape} />
          <shaderMaterial
            args={[{ uniforms, vertexShader, fragmentShader }]}
            side={DoubleSide}
            transparent
            depthWrite={false}
          />
        </mesh>
      ))}
      <mesh ref={glow} renderOrder={2}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          args={[{ uniforms: glowUniforms, vertexShader, fragmentShader: glowFragmentShader }]}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  )
}
