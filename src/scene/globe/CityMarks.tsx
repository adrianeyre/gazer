import { useEffect, type RefObject } from 'react'
import type { Points } from 'three'
import { MOST_CITIES, type ShownCity } from './globe-cities.ts'

/** Room around each mark for its dark border, in pixels. */
const BORDER = 2

const vertexShader = /* glsl */ `
  attribute float radius;
  attribute float isCapital;
  uniform float pixelRatio;
  varying float vRadius;
  varying float vIsCapital;

  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vRadius = radius;
    vIsCapital = isCapital;
    gl_PointSize = 2.0 * (radius + ${BORDER.toFixed(1)}) * pixelRatio;
  }
`

const fragmentShader = /* glsl */ `
  uniform float pixelRatio;
  varying float vRadius;
  varying float vIsCapital;

  // How far a point is outside a star with five points, or less than 0 inside it.
  float star(vec2 at, float radius) {
    const vec2 a = vec2(0.809016994, -0.587785252);
    const vec2 b = vec2(-0.809016994, -0.587785252);
    at.x = abs(at.x);
    at -= 2.0 * max(dot(a, at), 0.0) * a;
    at -= 2.0 * max(dot(b, at), 0.0) * b;
    at.x = abs(at.x);
    at.y -= radius;
    vec2 edge = 0.45 * vec2(0.587785252, 0.809016994) - vec2(0.0, 1.0);
    float along = clamp(dot(at, edge) / dot(edge, edge), 0.0, radius);
    return length(at - edge * along) * sign(at.y * edge.x - at.x * edge.y);
  }

  void main() {
    vec2 at = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
    at *= 2.0 * (vRadius + ${BORDER.toFixed(1)});
    float outside = vIsCapital > 0.5 ? star(at, vRadius) : length(at) - vRadius;
    float soft = 0.5 / pixelRatio;
    float mark = 1.0 - smoothstep(-soft, soft, outside);
    // The dark border keeps it clear against snow and clouds.
    float border = 0.8 * (1.0 - smoothstep(0.75, ${BORDER.toFixed(1)}, outside));
    float alpha = max(mark, border);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vec3(1.0) * mark / alpha, alpha);
    #include <colorspace_fragment>
  }
`

const uniforms = { pixelRatio: { value: 1 } }

// Filled in for each frame.
const ATTRIBUTES = {
  position: new Float32Array(MOST_CITIES * 3),
  radius: new Float32Array(MOST_CITIES),
  isCapital: new Float32Array(MOST_CITIES),
}

let last: readonly ShownCity[] = []
/** Those in the last frame, the most important first. */
export const shownCities = () => last

/** Puts the Cities in place for the next frame. The first come in front of the rest. */
export function placeCityMarks(
  { geometry }: Points,
  shown: readonly ShownCity[],
  { viewport }: { viewport: { dpr: number } },
) {
  uniforms.pixelRatio.value = viewport.dpr
  last = shown
  shown.forEach(({ city, ground, radius }, index) => {
    const slot = shown.length - 1 - index
    ground.toArray(ATTRIBUTES.position, slot * 3)
    ATTRIBUTES.radius[slot] = radius
    ATTRIBUTES.isCapital[slot] = city.isCapital ? 1 : 0
  })
  geometry.setDrawRange(0, shown.length)
  for (const name of Object.keys(ATTRIBUTES)) {
    const attribute = geometry.getAttribute(name)
    if ('needsUpdate' in attribute) attribute.needsUpdate = true
  }
}

/**
 * Cities, all in one draw call: a star for a Capital and a dot for any other. `placeCityMarks` says
 * where they are. They are under everything that flies.
 */
export function CityMarks({ points }: { points: RefObject<Points | null> }) {
  useEffect(
    () => () => {
      last = []
    },
    [],
  )
  return (
    <points ref={points} renderOrder={1.2} frustumCulled={false}>
      <bufferGeometry drawRange={{ start: 0, count: 0 }}>
        <bufferAttribute attach="attributes-position" args={[ATTRIBUTES.position, 3]} />
        <bufferAttribute attach="attributes-radius" args={[ATTRIBUTES.radius, 1]} />
        <bufferAttribute attach="attributes-isCapital" args={[ATTRIBUTES.isCapital, 1]} />
      </bufferGeometry>
      <shaderMaterial
        args={[{ uniforms, vertexShader, fragmentShader }]}
        transparent
        // The Earth hides these all at once or not at all, or it would cut them in half.
        depthTest={false}
        depthWrite={false}
      />
    </points>
  )
}
