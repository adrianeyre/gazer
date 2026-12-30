import { useMemo, type RefObject } from 'react'
import { BufferAttribute, type Points, type Vector3 } from 'three'
import { useSatelliteStore } from '../store/satellite-store.ts'
import type { Mark } from './sky-satellites.ts'

const vertexShader = /* glsl */ `
  attribute float size;
  attribute float shape;
  attribute float isHollow;
  uniform float pixelRatio;
  varying float vSize;
  varying float vShape;
  varying float vIsHollow;

  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vSize = size;
    vShape = shape;
    vIsHollow = isHollow;
    gl_PointSize = size * pixelRatio;
  }
`

const fragmentShader = /* glsl */ `
  uniform float pixelRatio;
  varying float vSize;
  varying float vShape;
  varying float vIsHollow;

  const vec3 COLOUR = vec3(0.45, 1.0, 0.8);

  // How far a point is outside a box around the middle, or less than 0 inside it.
  float box(vec2 point, vec2 halfSize) {
    vec2 away = abs(point) - halfSize;
    return length(max(away, 0.0)) + min(max(away.x, away.y), 0.0);
  }

  // A body with a panel on each side.
  float satellite(vec2 at) {
    vec2 side = vec2(abs(at.x), at.y);
    float body = box(at, vec2(0.11, 0.15));
    float arm = box(at, vec2(0.2, 0.025));
    float panel = box(side - vec2(0.31, 0.0), vec2(0.13, 0.11));
    return min(min(body, arm), panel);
  }

  // A long truss with four panels at each end, and modules across the middle.
  float iss(vec2 at) {
    vec2 side = abs(at);
    float truss = box(at, vec2(0.4, 0.025));
    float modules = box(at, vec2(0.055, 0.17));
    float inner = box(side - vec2(0.24, 0.16), vec2(0.045, 0.12));
    float outer = box(side - vec2(0.38, 0.16), vec2(0.045, 0.12));
    return min(min(truss, modules), min(inner, outer));
  }

  // Its shape, from SHAPES.
  float shapeAt(vec2 at) {
    if (vShape > 1.5) return length(at) - 0.35;
    return vShape > 0.5 ? iss(at) : satellite(at);
  }

  void main() {
    vec2 fromMiddle = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
    // On a slant, so that it looks like neither an aircraft nor the lines of the grid.
    vec2 at = mat2(0.8, 0.6, -0.6, 0.8) * fromMiddle;
    float outside = shapeAt(at) * vSize;
    float soft = 0.5 / pixelRatio;
    float filled = 1.0 - smoothstep(-soft, soft, outside);
    // What is not Visible is only an outline.
    float line = 1.0 - smoothstep(0.5 - soft, 0.5 + soft, abs(outside));
    float mark = mix(filled, line * 0.9, vIsHollow);

    // The dark border keeps it clear against a bright sky.
    float border = 0.7 * (1.0 - smoothstep(0.5, 2.0, outside));
    float alpha = max(mark, border * mix(1.0, 0.6, vIsHollow));
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(COLOUR * mark / alpha, alpha);
    #include <colorspace_fragment>
  }
`

const uniforms = { pixelRatio: { value: 1 } }

/** Room is made for this many at a time, which is several times as many as the default groups have. */
const ROOM_STEP = 500

/** How many numbers each satellite has in each attribute. */
const ATTRIBUTES = { position: 3, size: 1, shape: 1, isHollow: 1 }

/** The numbers the shader knows the shapes by. */
const SHAPES = { satellite: 0, iss: 1, dot: 2 }

/**
 * Starts putting satellites in place for the next frame. Those added last come in front of the rest.
 * Nothing changes until `finish`.
 */
export function startSatelliteMarks(
  { geometry }: Points,
  { viewport }: { viewport: { dpr: number } },
) {
  uniforms.pixelRatio.value = viewport.dpr
  const { position, size, shape: shapes, isHollow } = geometry.attributes
  let count = 0

  return {
    /** `at` is where it is in the scene, and is not kept. A hollow one is only an outline. */
    add(at: Vector3, { shape, pixels }: Mark, isOutline: boolean) {
      // There is room for them all, except in the moment before React makes more.
      if (!position || count >= position.count) return
      position.setXYZ(count, at.x, at.y, at.z)
      size?.setX(count, pixels)
      shapes?.setX(count, SHAPES[shape])
      isHollow?.setX(count, isOutline ? 1 : 0)
      count += 1
    },
    finish() {
      geometry.setDrawRange(0, count)
      for (const attribute of [position, size, shapes, isHollow]) {
        if (!(attribute instanceof BufferAttribute) || count === 0) continue
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, count * attribute.itemSize)
        attribute.needsUpdate = true
      }
    },
  }
}

interface Props {
  points: RefObject<Points | null>
  /** Whether what is nearer in the scene hides them. */
  depthTest?: boolean
}

/** Satellites, all in one draw call. `startSatelliteMarks` says where they are. */
export function SatelliteMarks({ points, depthTest = true }: Props) {
  // Making new room lets go of the old, so the full catalogue takes no memory once it is off.
  const room = useSatelliteStore(
    ({ satellites }) => Math.max(1, Math.ceil(satellites.size / ROOM_STEP)) * ROOM_STEP,
  )
  const attributes = useMemo(
    () =>
      Object.entries(ATTRIBUTES).map(([name, itemSize]) => ({
        name,
        args: [new Float32Array(room * itemSize), itemSize] as const,
      })),
    [room],
  )

  return (
    // The satellites move, so bounds worked out once would hide them wrongly.
    <points ref={points} renderOrder={1.5} frustumCulled={false}>
      <bufferGeometry key={room} drawRange={{ start: 0, count: 0 }}>
        {attributes.map(({ name, args }) => (
          <bufferAttribute key={name} attach={`attributes-${name}`} args={[...args]} />
        ))}
      </bufferGeometry>
      <shaderMaterial
        args={[{ uniforms, vertexShader, fragmentShader }]}
        transparent
        depthTest={depthTest}
        depthWrite={false}
      />
    </points>
  )
}
