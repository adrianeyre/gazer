import { BackSide, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry } from 'three'
import type { Texture, WebGLRenderer } from 'three'

const vertexShader = /* glsl */ `
  varying vec3 vWay;
  void main() {
    vWay = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

/** Black space above, and the bright, cloudy Earth below, with its blue edge. */
const fragmentShader = /* glsl */ `
  varying vec3 vWay;
  void main() {
    float up = normalize(vWay).y;
    vec3 earth = mix(vec3(0.32, 0.45, 0.66), vec3(0.62, 0.68, 0.74), smoothstep(-0.35, -1.0, up));
    vec3 edge = vec3(0.4, 0.62, 1.0) * exp(-abs(up + 0.3) * 14.0);
    vec3 space = vec3(0.012, 0.014, 0.02);
    gl_FragColor = vec4(mix(space, earth, smoothstep(-0.26, -0.36, up)) + edge * 0.8, 1.0);
  }
`

/** What shiny parts of a satellite reflect. Metal is black without something around it. */
export function makeEnvironment(renderer: WebGLRenderer): {
  texture: Texture
  release: () => void
} {
  const geometry = new SphereGeometry(10, 32, 24)
  const material = new ShaderMaterial({ vertexShader, fragmentShader, side: BackSide })
  const scene = new Scene().add(new Mesh(geometry, material))
  const generator = new PMREMGenerator(renderer)
  const target = generator.fromScene(scene, 0.02)
  generator.dispose()
  geometry.dispose()
  material.dispose()
  return { texture: target.texture, release: () => target.dispose() }
}
