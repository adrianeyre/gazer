import { BackSide, Color, Vector3 } from 'three'
import { DOME_DISTANCE, toScene } from './scene-space.ts'
import { skyColours } from './sky-colours.ts'
import { useObserverFrame } from './useObserverFrame.ts'

const vertexShader = /* glsl */ `
  varying vec3 vDirection;

  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  varying vec3 vDirection;

  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 glow;
  uniform vec3 sunSide;

  // Breaks up the bands that a dark gradient would otherwise show.
  float noise(vec2 pixel) {
    return fract(sin(dot(pixel, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  }

  void main() {
    vec3 direction = normalize(vDirection);
    float up = max(direction.y, 0.0);
    float nearSun = 0.5 + 0.5 * dot(direction, sunSide);

    vec3 sky = mix(horizon, zenith, pow(up, 0.5));
    sky += glow * nearSun * nearSun * nearSun * exp(-6.0 * up);

    gl_FragColor = vec4(sky, 1.0);
    #include <colorspace_fragment>
    gl_FragColor.rgb += noise(gl_FragCoord.xy) / 255.0;
  }
`

const uniforms = {
  zenith: { value: new Color() },
  horizon: { value: new Color() },
  glow: { value: new Color() },
  sunSide: { value: new Vector3() },
}

/** The sky behind everything, coloured by the Sun's elevation. */
export function SkyDome() {
  useObserverFrame(({ sun }) => {
    const colours = skyColours(sun.elevation)
    uniforms.zenith.value.copy(colours.zenith)
    uniforms.horizon.value.copy(colours.horizon)
    uniforms.glow.value.copy(colours.glow)
    // The point on the horizon below or above the Sun.
    uniforms.sunSide.value.copy(toScene({ azimuth: sun.azimuth, elevation: 0 }))
  })

  return (
    <mesh>
      <sphereGeometry args={[DOME_DISTANCE, 64, 32]} />
      <shaderMaterial
        args={[{ uniforms, vertexShader, fragmentShader }]}
        side={BackSide}
        depthWrite={false}
      />
    </mesh>
  )
}
