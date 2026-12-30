import type { RefObject } from 'react'
import type { Points, Texture, Vector3 } from 'three'
import { createOutlineTexture, OUTLINES, type OutlineName } from './aircraft-outlines.ts'

/** More than the busiest sky is likely to hold. Any beyond the first of these are not drawn. */
const MOST_AIRCRAFT = 600

const vertexShader = /* glsl */ `
  attribute vec3 ahead;
  attribute float outline;
  attribute float size;
  attribute float opacity;
  uniform float pixelRatio;
  uniform float aspect;
  varying vec2 vNose;
  varying float vOutline;
  varying float vOpacity;

  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    // Which way the nose points on the screen.
    vec4 front = projectionMatrix * modelViewMatrix * vec4(ahead, 1.0);
    vec2 nose = (front.xy / front.w - gl_Position.xy / gl_Position.w) * vec2(aspect, 1.0);
    float along = length(nose);
    vNose = along > 0.0 ? nose / along : vec2(0.0, 1.0);
    vOutline = outline;
    vOpacity = opacity;
    gl_PointSize = size * pixelRatio;
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D outlines;
  varying vec2 vNose;
  varying float vOutline;
  varying float vOpacity;

  const vec3 COLOUR = vec3(1.0, 0.72, 0.2);

  void main() {
    vec2 fromMiddle = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
    vec2 inOutline = vec2(dot(fromMiddle, vec2(vNose.y, -vNose.x)), dot(fromMiddle, vNose)) + 0.5;
    vec2 parts = texture2D(outlines, vec2((vOutline + inOutline.x) / ${OUTLINES.length.toFixed(1)}, inOutline.y)).rg;
    // Turning brings in the outlines on each side.
    vec2 within = step(0.0, inOutline) * step(inOutline, vec2(1.0));
    parts *= within.x * within.y;

    // The dark border keeps it clear against a bright sky.
    float alpha = max(parts.r, parts.g * 0.8);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(COLOUR * parts.r / alpha, alpha * vOpacity);
    #include <colorspace_fragment>
  }
`

const uniforms = {
  /** Drawn for the first frame. */
  outlines: { value: null as Texture | null },
  pixelRatio: { value: 1 },
  aspect: { value: 1 },
}

// Filled in for each frame.
const ATTRIBUTES = {
  position: new Float32Array(MOST_AIRCRAFT * 3),
  ahead: new Float32Array(MOST_AIRCRAFT * 3),
  outline: new Float32Array(MOST_AIRCRAFT),
  size: new Float32Array(MOST_AIRCRAFT),
  opacity: new Float32Array(MOST_AIRCRAFT),
}

/** An aircraft to draw. */
export interface AircraftMark {
  /** Where it is in the scene, and a point just in front of its nose. */
  at: Vector3
  front: Vector3
  outline: OutlineName
  /** How wide it is. */
  pixels: number
  opacity: number
}

interface Screen {
  size: { width: number; height: number }
  viewport: { dpr: number }
}

/** Puts the aircraft in place for the next frame. The first come in front of the rest. */
export function placeAircraftMarks(
  { geometry }: Points,
  marks: readonly AircraftMark[],
  { size, viewport }: Screen,
) {
  uniforms.outlines.value ??= createOutlineTexture()
  uniforms.pixelRatio.value = viewport.dpr
  uniforms.aspect.value = size.width / size.height
  const drawn = marks.slice(0, MOST_AIRCRAFT)
  drawn.toReversed().forEach(({ at, front, outline, pixels, opacity }, index) => {
    ATTRIBUTES.position.set(at.toArray(), index * 3)
    ATTRIBUTES.ahead.set(front.toArray(), index * 3)
    ATTRIBUTES.outline[index] = OUTLINES.indexOf(outline)
    ATTRIBUTES.size[index] = pixels
    ATTRIBUTES.opacity[index] = opacity
  })
  geometry.setDrawRange(0, drawn.length)
  for (const name of Object.keys(ATTRIBUTES)) {
    const attribute = geometry.getAttribute(name)
    if ('needsUpdate' in attribute) attribute.needsUpdate = true
  }
}

interface Props {
  points: RefObject<Points | null>
  /** Whether what is nearer in the scene hides them. */
  depthTest?: boolean
}

/** Aircraft, all in one draw call. `placeAircraftMarks` says where they are. */
export function AircraftMarks({ points, depthTest = true }: Props) {
  return (
    // The aircraft move, so bounds worked out once would hide them wrongly.
    <points ref={points} renderOrder={2} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[ATTRIBUTES.position, 3]} />
        <bufferAttribute attach="attributes-ahead" args={[ATTRIBUTES.ahead, 3]} />
        <bufferAttribute attach="attributes-outline" args={[ATTRIBUTES.outline, 1]} />
        <bufferAttribute attach="attributes-size" args={[ATTRIBUTES.size, 1]} />
        <bufferAttribute attach="attributes-opacity" args={[ATTRIBUTES.opacity, 1]} />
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
