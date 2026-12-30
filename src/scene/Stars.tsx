import { useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { AdditiveBlending, type Points } from 'three'
import { faintestVisible } from '../astro/visibility.ts'
import { CONSTELLATIONS } from '../data/catalogs/constellations.ts'
import { STARS } from '../data/catalogs/stars.ts'
import { useLayerStore } from '../store/layer-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { limitStars } from './performance-mode.ts'
import { STARS_DISTANCE, starsToScene, starVector } from './scene-space.ts'
import { faintestDrawn, faintestRing, starColour } from './star-looks.ts'
import { useObserverFrame } from './useObserverFrame.ts'

const vertexShader = /* glsl */ `
  attribute float magnitude;
  attribute vec3 colour;
  attribute float isJoined;
  uniform float faintestVisible;
  uniform float faintestDrawn;
  uniform float faintestRing;
  uniform float areLinesOn;
  uniform float pixelRatio;
  varying vec3 vColour;
  varying float vSize;
  varying float vBrightness;
  varying float vIsRing;

  void main() {
    // How far inside the limit the star is, in magnitudes. Below 0, it is not Visible.
    float margin = faintestVisible - magnitude;
    bool isVisible = margin >= 0.0;
    // A constellation line needs a star at each end, however wide the view.
    bool isDrawn = isVisible
      ? magnitude <= faintestDrawn || isJoined * areLinesOn > 0.5
      : magnitude <= faintestRing;

    gl_Position = isDrawn
      ? projectionMatrix * modelViewMatrix * vec4(position, 1.0)
      : vec4(2.0, 2.0, 2.0, 1.0); // Out of view.
    vColour = colour;
    vIsRing = isVisible ? 0.0 : 1.0;
    // A lower magnitude is a brighter star. A hollow ring needs room for its hole.
    vSize = isVisible ? 2.0 + 6.5 * exp(-0.35 * magnitude) : 6.0;
    // One that was a ring starts as bright as the ring was, and any other starts from nothing.
    float start = magnitude <= faintestRing ? 0.4 : 0.0;
    float brightest = clamp(1.25 - 0.13 * magnitude, 0.4, 1.0);
    vBrightness = isVisible ? mix(start, brightest, smoothstep(0.0, 1.0, margin)) : 0.4;
    gl_PointSize = vSize * pixelRatio;
  }
`

const fragmentShader = /* glsl */ `
  varying vec3 vColour;
  varying float vSize;
  varying float vBrightness;
  varying float vIsRing;

  void main() {
    float fromMiddle = 2.0 * length(gl_PointCoord - 0.5);
    float disc = 1.0 - smoothstep(0.3, 1.0, fromMiddle);
    float ring = 1.0 - smoothstep(0.5, 1.0, abs(fromMiddle * vSize * 0.5 - 2.0));
    gl_FragColor = vec4(vColour, vBrightness * mix(disc, ring, vIsRing));
    #include <colorspace_fragment>
  }
`

const uniforms = {
  faintestVisible: { value: 0 },
  faintestDrawn: { value: 0 },
  faintestRing: { value: 0 },
  areLinesOn: { value: 0 },
  pixelRatio: { value: 1 },
}

const POSITIONS = new Float32Array(
  STARS.flatMap((star) => starVector(star).multiplyScalar(STARS_DISTANCE).toArray()),
)
const MAGNITUDES = new Float32Array(STARS.map(({ magnitude }) => magnitude))
const COLOURS = new Float32Array(
  STARS.flatMap(({ colourIndex }) => starColour(colourIndex).toArray()),
)
const IS_JOINED = new Float32Array(STARS.length)
for (const star of CONSTELLATIONS.flatMap(({ lines }) => lines.flat())) IS_JOINED[star] = 1

/**
 * The stars, all in one draw call. The brighter ones are faint rings until the sky is dark enough for
 * them to be Visible, and then each is a dot. `findVisibility` compares it with the same limit.
 */
export function Stars() {
  const pixelRatio = useThree((state) => state.viewport.dpr)
  const points = useRef<Points>(null)

  useObserverFrame(({ place, time, sun }) => {
    if (!points.current) return
    const { fieldOfView } = useLookStore.getState()
    uniforms.faintestVisible.value = faintestVisible(sun.elevation)
    uniforms.faintestDrawn.value = limitStars(faintestDrawn(fieldOfView))
    uniforms.faintestRing.value = limitStars(faintestRing(fieldOfView))
    const { stars, constellations, constellationLines } = useLayerStore.getState()
    uniforms.areLinesOn.value = constellations && constellationLines ? 1 : 0
    uniforms.pixelRatio.value = pixelRatio
    // Without a place, there is no telling which stars are up.
    points.current.visible = place !== null && stars
    if (place) points.current.quaternion.setFromRotationMatrix(starsToScene(place, time))
  })

  return (
    <points ref={points} visible={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[POSITIONS, 3]} />
        <bufferAttribute attach="attributes-magnitude" args={[MAGNITUDES, 1]} />
        <bufferAttribute attach="attributes-colour" args={[COLOURS, 3]} />
        <bufferAttribute attach="attributes-isJoined" args={[IS_JOINED, 1]} />
      </bufferGeometry>
      <shaderMaterial
        args={[{ uniforms, vertexShader, fragmentShader }]}
        blending={AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </points>
  )
}
