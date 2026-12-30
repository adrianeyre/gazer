import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { AdditiveBlending, BackSide, MathUtils, Vector3, Vector4, type Texture } from 'three'
import { sunOverheadAt } from '../../astro/solar-system.ts'
import type { LandShape } from '../../data/landmarks/land-map.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { shownLandmark, useLandmarkStore } from '../../store/landmark-store.ts'
import { useObserverFrame } from '../useObserverFrame.ts'
import { makeEarthShape } from './earth-shape.ts'
import { makeLandMask } from './land-mask.ts'
import { placeToGlobe, upAt } from './globe-space.ts'
import type { EarthMaps } from './useEarthMaps.ts'

const COLUMNS = 192
const ROWS = 96
/** Coastlines go just above the sea, so that the two do not flicker. */
const COAST_HEIGHT_KM = 4
/** How far the glow of the air reaches, in the Earth's radius. */
const AIR = 1.035

const surfaceVertexShader = /* glsl */ `
  varying vec3 vUp;
  varying vec3 vPosition;
  varying vec2 vUv;

  void main() {
    // The Earth is never turned, so these are already on the axes of the scene.
    vUp = normal;
    vPosition = position;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const surfaceFragmentShader = /* glsl */ `
  uniform sampler2D day;
  uniform sampler2D night;
  uniform float hasDay;
  uniform float hasNight;
  uniform vec3 sunlight;
  // From 0 far away to 1 when the pixels of the maps would show.
  uniform float closeness;
  // Where the Landmark that is picked out is, and the one under the mouse.
  uniform sampler2D pickedMask;
  uniform vec4 pickedBox;
  uniform sampler2D pointedMask;
  uniform vec4 pointedBox;
  varying vec3 vUp;
  varying vec3 vPosition;
  varying vec2 vUv;

  // Blends 16 pixels of a map instead of 4 (a cubic B-spline), so that its squares do not show.
  vec3 smoothly(sampler2D map) {
    vec2 size = vec2(textureSize(map, 0));
    vec2 at = vUv * size - 0.5;
    vec2 part = fract(at);
    at -= part;
    vec2 w0 = (1.0 - part) * (1.0 - part) * (1.0 - part) / 6.0;
    vec2 w1 = 2.0 / 3.0 - 0.5 * part * part * (2.0 - part);
    vec2 w3 = part * part * part / 6.0;
    vec2 w2 = 1.0 - w0 - w1 - w3;
    vec2 low = w0 + w1;
    vec2 high = w2 + w3;
    vec2 from = (at - 0.5 + w1 / low) / size;
    vec2 to = (at + 1.5 + w3 / high) / size;
    return low.y * (low.x * textureLod(map, from, 0.0).rgb + high.x * textureLod(map, vec2(to.x, from.y), 0.0).rgb)
      + high.y * (low.x * textureLod(map, vec2(from.x, to.y), 0.0).rgb + high.x * textureLod(map, to, 0.0).rgb);
  }

  vec3 read(sampler2D map) {
    vec3 sharp = texture2D(map, vUv).rgb;
    return closeness > 0.0 ? mix(sharp, smoothly(map), closeness) : sharp;
  }

  // The box has the west, the south, the width and the height of a mask, in degrees.
  float inside(sampler2D mask, vec4 box) {
    if (box.z <= 0.0) return 0.0;
    vec2 at = vec2(mod(vUv.x * 360.0 - 180.0 - box.x, 360.0), vUv.y * 180.0 - 90.0 - box.y) / box.zw;
    return at.x > 1.0 || at.y < 0.0 || at.y > 1.0 ? 0.0 : texture2D(mask, at).r;
  }

  void main() {
    vec3 up = normalize(vUp);
    float height = dot(up, sunlight);
    // Twilight ends with the Sun 18 degrees down, but most of the light has gone by 6.
    float light = smoothstep(-0.1, 0.12, height);
    vec3 lit = mix(vec3(0.02, 0.07, 0.17), read(day) * 1.5, hasDay);
    vec3 dark = mix(vec3(0.002, 0.005, 0.014), read(night) * 1.3 + vec3(0.001, 0.002, 0.006), hasNight);
    vec3 colour = mix(dark, lit * mix(0.45, 1.0, clamp(height * 1.6, 0.0, 1.0)), light);

    // Close up, the map is only a backdrop for the planes.
    colour *= mix(1.0, 0.7, closeness);

    // The air is thickest to look through at the edge.
    float slant = 1.0 - max(dot(normalize(cameraPosition - vPosition), up), 0.0);
    colour += vec3(0.16, 0.38, 0.85) * pow(slant, 3.0) * mix(0.08, 0.8, light);
    colour = mix(colour, vec3(1.0, 0.98, 0.92), 0.2 * inside(pointedMask, pointedBox));
    colour = mix(colour, vec3(1.0, 0.62, 0.1), 0.3 * inside(pickedMask, pickedBox));
    gl_FragColor = vec4(colour, 1.0);
    #include <colorspace_fragment>
  }
`

const airFragmentShader = /* glsl */ `
  uniform vec3 sunlight;
  varying vec3 vPosition;
  const float AIR = ${AIR.toFixed(3)};

  void main() {
    vec3 way = normalize(vPosition - cameraPosition);
    // How near the line of sight comes to the middle of the Earth.
    vec3 nearest = cameraPosition - way * dot(cameraPosition, way);
    float height = clamp((length(nearest) - 1.0) / (AIR - 1.0), 0.0, 1.0);
    float light = smoothstep(-0.25, 0.2, dot(normalize(nearest), sunlight));
    float glow = pow(1.0 - height, 3.0) * mix(0.05, 0.6, light);
    gl_FragColor = vec4(vec3(0.3, 0.6, 1.0) * glow, 1.0);
    #include <colorspace_fragment>
  }
`

const uniforms = {
  day: { value: null as Texture | null },
  night: { value: null as Texture | null },
  hasDay: { value: 0 },
  hasNight: { value: 0 },
  sunlight: { value: new Vector3(0, 0, 1) },
  closeness: { value: 0 },
  pickedMask: { value: null as Texture | null },
  pickedBox: { value: new Vector4() },
  pointedMask: { value: null as Texture | null },
  pointedBox: { value: new Vector4() },
}

function showMaps({ day, night }: Pick<EarthMaps, 'day' | 'night'>) {
  uniforms.day.value = day
  uniforms.night.value = night
  uniforms.hasDay.value = day ? 1 : 0
  uniforms.hasNight.value = night ? 1 : 0
}

/** Lights up a Landmark until this is called again, or until what it gives back is called. */
function light(name: 'picked' | 'pointed', shape: LandShape | undefined): () => void {
  const mask = shape ? makeLandMask(shape) : null
  uniforms[`${name}Mask`].value = mask?.texture ?? null
  uniforms[`${name}Box`].value.copy(mask?.box ?? NOWHERE)
  return () => {
    mask?.texture.dispose()
    uniforms[`${name}Mask`].value = null
    uniforms[`${name}Box`].value.copy(NOWHERE)
  }
}
const NOWHERE = new Vector4()

/** Lights up the Landmark that is picked out, and the one under the mouse. */
function useLight(name: 'picked' | 'pointed') {
  const invalidate = useThree((state) => state.invalidate)
  const shape = useLandmarkStore((state) => {
    const id = name === 'picked' ? shownLandmark(state) : state.pointed
    // What is picked out is lit already.
    return id === null || (name === 'pointed' && id === shownLandmark(state))
      ? undefined
      : state.map?.shapes.get(id)
  })
  useEffect(() => {
    const stop = light(name, shape)
    invalidate()
    return stop
  }, [invalidate, name, shape])
}

/** The Earth, lit by the Sun for the clock's time, with city lights on its night side. */
export function Earth({ maps }: { maps: EarthMaps }) {
  const invalidate = useThree((state) => state.invalidate)
  useLight('picked')
  useLight('pointed')
  const shape = useMemo(() => makeEarthShape(COLUMNS, ROWS), [])
  const coast = useMemo(() => makeCoast(maps.coastlines), [maps.coastlines])

  useEffect(() => {
    showMaps(maps)
    invalidate()
    // Nothing may hold on to a map once the view has closed.
    return () => showMaps({ day: null, night: null })
  }, [invalidate, maps])

  useObserverFrame(({ time }) => {
    uniforms.sunlight.value.copy(upAt(sunOverheadAt(time)))
    const { altitude } = useGlobeStore.getState().look
    uniforms.closeness.value = 1 - MathUtils.smoothstep(altitude, 0.3, 1)
  })

  return (
    <>
      <mesh renderOrder={-2}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[shape.positions, 3]} />
          <bufferAttribute attach="attributes-normal" args={[shape.normals, 3]} />
          <bufferAttribute attach="attributes-uv" args={[shape.uvs, 2]} />
          <bufferAttribute attach="index" args={[shape.indices, 1]} />
        </bufferGeometry>
        <shaderMaterial
          args={[
            {
              uniforms,
              vertexShader: surfaceVertexShader,
              fragmentShader: surfaceFragmentShader,
            },
          ]}
        />
      </mesh>
      {coast.length > 0 && (
        // A new list needs new buffers.
        <lineSegments key={coast.length} renderOrder={-1}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[coast, 3]} />
          </bufferGeometry>
          <lineBasicMaterial color="#dbe9ff" transparent opacity={0.55} depthWrite={false} />
        </lineSegments>
      )}
      <mesh scale={AIR} renderOrder={-3}>
        <sphereGeometry args={[1, 96, 48]} />
        <shaderMaterial
          args={[
            {
              uniforms: { sunlight: uniforms.sunlight },
              vertexShader: airVertexShader,
              fragmentShader: airFragmentShader,
            },
          ]}
          side={BackSide}
          blending={AdditiveBlending}
          transparent
          depthWrite={false}
        />
      </mesh>
    </>
  )
}

const airVertexShader = /* glsl */ `
  varying vec3 vPosition;

  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vPosition = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

/** Every coastline as separate pieces, for one draw call. */
function makeCoast(coastlines: EarthMaps['coastlines']): Float32Array {
  const pieces = coastlines.flatMap((line) => {
    const points = line.map((point) => placeToGlobe({ ...point, heightKm: COAST_HEIGHT_KM }))
    return points.slice(1).flatMap((point, index) => [points[index] ?? point, point])
  })
  const positions = new Float32Array(pieces.length * 3)
  pieces.forEach((point, index) => point.toArray(positions, index * 3))
  return positions
}
