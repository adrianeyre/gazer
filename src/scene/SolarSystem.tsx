import { useThree } from '@react-three/fiber'
import { useEffect, useRef, type RefObject } from 'react'
import {
  AdditiveBlending,
  Color,
  MathUtils,
  Vector3,
  type BufferGeometry,
  type Group,
  type Mesh,
} from 'three'
import { sunFromMoon } from '../astro/moon.ts'
import { BODIES, type BodyName } from '../astro/solar-system.ts'
import { isShown, useLayerStore } from '../store/layer-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { BODY_COLOURS } from './body-colours.ts'
import { placeBodyLabels } from './BodyLabels.tsx'
import type { Box } from './boxes.ts'
import { MOON_DISTANCE, PLANETS_DISTANCE, SUN_DISTANCE, toScene } from './scene-space.ts'
import { discRadii, findBodies, markerSize } from './sky-bodies.ts'
import { useObserverFrame } from './useObserverFrame.ts'

/** How far the Sun's glow reaches, in widths of its disc. */
const GLOW = 6

const sunUniforms = { colour: { value: new Color() } }

const sunVertexShader = /* glsl */ `
  varying vec2 vFromMiddle;

  void main() {
    vFromMiddle = position.xy * ${GLOW.toFixed(1)};
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// Light adds to the sky behind it, so these colours are the ones shown, with no conversion.
const sunFragmentShader = /* glsl */ `
  uniform vec3 colour;
  varying vec2 vFromMiddle;

  void main() {
    float radius = length(vFromMiddle);
    float edge = fwidth(radius);
    float disc = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, radius);
    float fade = max(1.0 - radius / ${GLOW.toFixed(1)}, 0.0);
    gl_FragColor = vec4(colour * (disc + 0.6 * fade * fade * fade), 1.0);
  }
`

const moonUniforms = {
  /** Towards the Sun from the Moon. */
  sunlight: { value: new Vector3() },
  /** The colour of the lit side. */
  light: { value: new Color() },
  earthshine: { value: 0 },
}

const moonVertexShader = /* glsl */ `
  varying vec3 vOutward;

  void main() {
    // The Moon is never turned, so this is already on the axes of the scene.
    vOutward = normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const moonFragmentShader = /* glsl */ `
  uniform vec3 sunlight;
  uniform vec3 light;
  uniform float earthshine;
  varying vec3 vOutward;

  void main() {
    float facing = dot(normalize(vOutward), sunlight);
    float edge = fwidth(facing);
    // The real Moon is nearly as bright at its edge as in its middle.
    float lit = smoothstep(-edge, edge, facing) * mix(0.75, 1.0, max(facing, 0.0));
    gl_FragColor = vec4(light * lit + earthshine, 1.0);
  }
`

/** What is drawn as a marker. The Moon has one only while it is not Visible. */
const MARKERS = BODIES.filter((name) => name !== 'Sun')
const COLOURS = new Float32Array(MARKERS.flatMap((name) => new Color(BODY_COLOURS[name]).toArray()))
const HAS_RINGS = new Float32Array(MARKERS.map((name) => (name === 'Saturn' ? 1 : 0)))
// Filled in for each frame.
const POSITIONS = new Float32Array(MARKERS.length * 3)
const SIZES = new Float32Array(MARKERS.length)
const SOLID = new Float32Array(MARKERS.length)

const markerUniforms = { pixelRatio: { value: 1 } }

const markerVertexShader = /* glsl */ `
  attribute vec3 colour;
  attribute float hasRings;
  attribute float size;
  attribute float solid;
  uniform float pixelRatio;
  varying vec3 vColour;
  varying float vHasRings;
  varying float vSize;
  varying float vSolid;

  void main() {
    vColour = colour;
    vHasRings = hasRings;
    vSize = size;
    vSolid = solid;
    gl_Position = size > 0.0
      ? projectionMatrix * modelViewMatrix * vec4(position, 1.0)
      : vec4(2.0, 2.0, 2.0, 1.0); // Out of view.
    gl_PointSize = size * pixelRatio;
  }
`

const markerFragmentShader = /* glsl */ `
  varying vec3 vColour;
  varying float vHasRings;
  varying float vSize;
  varying float vSolid;

  // All of these are in pixels.
  const float LINE = 1.6;
  const float DARK_EDGE = 1.2;

  float within(float distance, float limit) {
    return 1.0 - smoothstep(limit - 0.5, limit + 0.5, distance);
  }

  void main() {
    vec2 fromMiddle = (gl_PointCoord - 0.5) * vSize;
    float outer = vSize * 0.5 - DARK_EDGE - 0.5;
    float radius = mix(outer, outer * 0.5, vHasRings);

    // How far this pixel is from the line around the edge, or for Saturn, its rings if nearer.
    float outward = length(fromMiddle) - radius;
    float fromLine = abs(outward + LINE * 0.5);
    float shape = mix(within(fromLine, LINE * 0.5), within(outward, 0.0), vSolid);
    float backing = mix(within(fromLine, LINE * 0.5 + DARK_EDGE), within(outward, DARK_EDGE), vSolid);
    if (vHasRings > 0.5) {
      vec2 tilted = mat2(0.94, 0.34, -0.34, 0.94) * fromMiddle;
      float stretched = length(tilted * vec2(1.0, 3.0));
      // Roughly the distance to an ellipse, by dividing by how fast it changes.
      float fromRings = abs(stretched - outer) / max(length(tilted * vec2(1.0, 9.0)) / max(stretched, 0.01), 1.0);
      shape = max(shape, within(fromRings, 0.6));
      backing = max(backing, within(fromRings, 0.6 + DARK_EDGE));
    }

    // The dark edge keeps a pale marker clear against a bright sky.
    gl_FragColor = vec4(vColour * shape, max(shape, backing * 0.5));
    if (gl_FragColor.a < 0.01) discard;
    gl_FragColor.rgb /= gl_FragColor.a;
    #include <colorspace_fragment>
  }
`

const HIGH_SUN = new Color('#fff3c4')
const LOW_SUN = new Color('#ffb060')
const MOON_BY_NIGHT = new Color(1, 0.98, 0.93)
/** Orange, which the blue of the sky behind turns white. */
const MOON_BY_DAY = new Color(0.52, 0.4, 0.26)

/**
 * The Sun, the Moon and the planets, with their labels. A planet is a dot when it is Visible and a
 * hollow ring when it is not, so the difference does not depend on colour.
 */
export function SolarSystem({
  labels,
  onPlace,
}: {
  labels: RefObject<HTMLDivElement | null>
  /** Told in each frame which parts of the screen the objects and their labels cover. */
  onPlace: (taken: readonly Box[]) => void
}) {
  const { camera, size, viewport, invalidate } = useThree()
  const group = useRef<Group>(null)
  const sun = useRef<Mesh>(null)
  const moon = useRef<Mesh>(null)
  const markers = useRef<BufferGeometry>(null)

  useEffect(() => useLayerStore.subscribe(() => invalidate()), [invalidate])

  useObserverFrame(({ place, time }) => {
    if (!group.current || !sun.current || !moon.current || !markers.current) return
    // Without a place, there is no telling where they are.
    group.current.visible = place !== null
    const bodies = place && findBodies(place, time)
    const degreesPerPixel = useLookStore.getState().fieldOfView / size.height

    if (!bodies) {
      if (labels.current) onPlace(placeBodyLabels(labels.current, null, () => 0, camera, size))
      return
    }

    const { Sun, Moon } = bodies
    const radii = discRadii(Sun.position, Moon.position, degreesPerPixel)

    sun.current.position.copy(toScene(Sun.position, SUN_DISTANCE))
    sun.current.lookAt(0, 0, 0)
    sun.current.scale.setScalar(SUN_DISTANCE * Math.tan(MathUtils.degToRad(radii.sun)) * GLOW)
    sunUniforms.colour.value
      .copy(LOW_SUN)
      .lerp(HIGH_SUN, MathUtils.smoothstep(Sun.position.elevation, 0, 15))
      .convertLinearToSRGB()

    moon.current.position.copy(toScene(Moon.position, MOON_DISTANCE))
    moon.current.scale.setScalar(MOON_DISTANCE * Math.sin(MathUtils.degToRad(radii.moon)))
    moonUniforms.sunlight.value.copy(toScene(sunFromMoon(Moon.position, Sun.position)))
    const daylight = MathUtils.smoothstep(Sun.position.elevation, -8, 4)
    // By day the Moon is pale, and its dark side is lost in the blue.
    moonUniforms.light.value.copy(MOON_BY_NIGHT).lerp(MOON_BY_DAY, daylight)
    moonUniforms.earthshine.value = MathUtils.lerp(0.07, 0, daylight)

    markerUniforms.pixelRatio.value = viewport.dpr
    const { position, size: sizes, solid } = markers.current.attributes
    const moonPixels = radii.moon / degreesPerPixel
    const layers = useLayerStore.getState()
    const isDrawn = (name: BodyName) => isShown({ kind: 'body', name }, layers)
    const sizeOf = (name: BodyName) => (isDrawn(name) ? markerSize(bodies[name], moonPixels) : 0)
    MARKERS.forEach((name, index) => {
      const at = toScene(bodies[name].position, PLANETS_DISTANCE)
      position?.setXYZ(index, at.x, at.y, at.z)
      sizes?.setX(index, sizeOf(name))
      solid?.setX(index, bodies[name].visibility.isVisible ? 1 : 0)
    })
    for (const attribute of [position, sizes, solid]) {
      if (attribute) attribute.needsUpdate = true
    }

    if (labels.current) {
      camera.updateMatrixWorld()
      const clearance = (name: BodyName) => {
        if (name === 'Sun') return radii.sun / degreesPerPixel + 4
        return Math.max(sizeOf(name) / 2, name === 'Moon' ? moonPixels : 0) + 4
      }
      const filter = { isDrawn, areLabelsOn: layers.labels }
      onPlace(placeBodyLabels(labels.current, bodies, clearance, camera, size, filter))
    }
  })

  return (
    <group ref={group} visible={false}>
      {/* Drawn before the constellations, stars and Sun, so that even its dark side hides those behind it. */}
      <mesh ref={moon} renderOrder={-3}>
        <sphereGeometry args={[1, 64, 32]} />
        <shaderMaterial
          args={[
            {
              uniforms: moonUniforms,
              vertexShader: moonVertexShader,
              fragmentShader: moonFragmentShader,
            },
          ]}
          blending={AdditiveBlending}
          transparent
        />
      </mesh>
      <mesh ref={sun} renderOrder={-1}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          args={[
            {
              uniforms: sunUniforms,
              vertexShader: sunVertexShader,
              fragmentShader: sunFragmentShader,
            },
          ]}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </mesh>
      {/* The markers move, so bounds worked out once would hide them wrongly. */}
      <points renderOrder={1} frustumCulled={false}>
        <bufferGeometry ref={markers}>
          <bufferAttribute attach="attributes-position" args={[POSITIONS, 3]} />
          <bufferAttribute attach="attributes-colour" args={[COLOURS, 3]} />
          <bufferAttribute attach="attributes-hasRings" args={[HAS_RINGS, 1]} />
          <bufferAttribute attach="attributes-size" args={[SIZES, 1]} />
          <bufferAttribute attach="attributes-solid" args={[SOLID, 1]} />
        </bufferGeometry>
        <shaderMaterial
          args={[
            {
              uniforms: markerUniforms,
              vertexShader: markerVertexShader,
              fragmentShader: markerFragmentShader,
            },
          ]}
          transparent
          depthWrite={false}
        />
      </points>
    </group>
  )
}
