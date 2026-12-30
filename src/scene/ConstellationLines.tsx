import { useThree } from '@react-three/fiber'
import { useRef } from 'react'
import type { LineSegments } from 'three'
import { faintestVisible } from '../astro/visibility.ts'
import { useLookStore } from '../store/look-store.ts'
import { CONSTELLATIONS } from '../data/catalogs/constellations.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import {
  PIECE_DISTANCES,
  PIECE_MAGNITUDES,
  PIECE_OWNERS,
  PIECE_POSITIONS,
} from './constellation-lines.ts'
import { starsToScene } from './scene-space.ts'
import { useObserverFrame } from './useObserverFrame.ts'

const vertexShader = /* glsl */ `
  attribute float magnitude;
  attribute vec2 fromStars;
  attribute float owner;
  uniform float chosen;
  uniform float faintestVisible;
  varying vec2 vFromStars;
  varying float vIsVisible;
  varying float vStrength;

  void main() {
    vFromStars = fromStars;
    vIsVisible = magnitude <= faintestVisible ? 1.0 : 0.0;
    // While one is picked out, the others step back.
    vStrength = chosen < 0.0 ? 0.5 : abs(owner - chosen) < 0.5 ? 1.0 : 0.16;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform float degreesPerPixel;
  varying vec2 vFromStars;
  varying float vIsVisible;
  varying float vStrength;

  // Both are in pixels.
  const float GAP = 7.0;
  const float DASH = 5.0;

  void main() {
    // Stop short of each star, so that the line does not blur it. A short line keeps its middle half.
    float gap = min(GAP * degreesPerPixel, 0.25 * (vFromStars.x + vFromStars.y));
    if (min(vFromStars.x, vFromStars.y) < gap) discard;
    bool isBetweenDashes = fract(vFromStars.x / (2.0 * DASH * degreesPerPixel)) > 0.5;
    if (vIsVisible < 0.5 && isBetweenDashes) discard;
    gl_FragColor = vec4(mix(vec3(0.62, 0.76, 1.0), vec3(0.87, 0.94, 1.0), step(0.75, vStrength)), vStrength);
    #include <colorspace_fragment>
  }
`

const uniforms = {
  chosen: { value: -1 },
  faintestVisible: { value: 0 },
  degreesPerPixel: { value: 0.1 },
}

/**
 * The lines of every constellation, all in one draw call. Each is solid once both of its stars are
 * Visible, and dashed until then, so the difference does not depend on colour.
 */
export function ConstellationLines() {
  const height = useThree((state) => state.size.height)
  const lines = useRef<LineSegments>(null)

  useObserverFrame(({ place, time, sun }) => {
    if (!lines.current) return
    uniforms.faintestVisible.value = faintestVisible(sun.elevation)
    uniforms.degreesPerPixel.value = useLookStore.getState().fieldOfView / height
    const { selected } = useSelectionStore.getState()
    uniforms.chosen.value =
      selected?.kind === 'constellation'
        ? CONSTELLATIONS.findIndex(({ id }) => id === selected.id)
        : -1
    lines.current.visible = place !== null
    if (place) lines.current.quaternion.setFromRotationMatrix(starsToScene(place, time))
  })

  return (
    // After the Moon, which hides what is behind it, and before the Sun, whose light covers them.
    <lineSegments ref={lines} visible={false} renderOrder={-2}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[PIECE_POSITIONS, 3]} />
        <bufferAttribute attach="attributes-fromStars" args={[PIECE_DISTANCES, 2]} />
        <bufferAttribute attach="attributes-owner" args={[PIECE_OWNERS, 1]} />
        <bufferAttribute attach="attributes-magnitude" args={[PIECE_MAGNITUDES, 1]} />
      </bufferGeometry>
      <shaderMaterial
        args={[{ uniforms, vertexShader, fragmentShader }]}
        transparent
        depthWrite={false}
      />
    </lineSegments>
  )
}
