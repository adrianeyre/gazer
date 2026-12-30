import { useMemo, type RefObject } from 'react'
import {
  AdditiveBlending,
  BackSide,
  Color,
  DoubleSide,
  Vector3,
  type Group,
  type Mesh,
  type Texture,
} from 'three'
import type { SolarBody } from '../../astro/orbits.ts'
import { BODY_COLOURS } from '../body-colours.ts'
import {
  hasThinRings,
  makeRingUniforms,
  readThinRings,
  ringShape,
  type ThinRinged,
} from '../thin-rings.ts'
import type { DetailScene } from './detail-scene.ts'
import type { GlobePictures } from './useDetailAssets.ts'

/** How much shorter each is from pole to pole than across its equator (NASA's fact sheets). */
const FLATTENING: Partial<Record<SolarBody, number>> = {
  Mars: 0.00589,
  Jupiter: 0.06487,
  Saturn: 0.09796,
  Uranus: 0.02293,
  Neptune: 0.01708,
}
interface Air {
  colour: string
  /** How much of it shows, from 0 to 1. */
  amount: number
  /** How far out it can be seen, in the planet's radius. It is drawn thicker than it is. */
  reach: number
}
/** The Moon and Mercury have none to speak of. */
const AIR: Partial<Record<SolarBody, Air>> = {
  Venus: { colour: '#ffe9b8', amount: 0.75, reach: 1.03 },
  Earth: { colour: '#5aa5ff', amount: 1, reach: 1.035 },
  Mars: { colour: '#e8a878', amount: 0.45, reach: 1.02 },
  Jupiter: { colour: '#e6cfae', amount: 0.4, reach: 1.012 },
  Saturn: { colour: '#ead9a8', amount: 0.4, reach: 1.012 },
  Uranus: { colour: '#a8ecf0', amount: 0.6, reach: 1.018 },
  Neptune: { colour: '#5f8cff', amount: 0.6, reach: 1.018 },
}
/** The edges of the picture of Saturn's rings, in its radius: 70,540 and 139,210 km from its middle. */
const RINGS = { inner: 1.1704, outer: 2.3099 }
/** How far the Sun's glow reaches, in its radius. */
const GLOW = 2

const shared = /* glsl */ `
  uniform sampler2D surface;
  uniform sampler2D rings;
  uniform float hasSurface;
  uniform float hasRings;
  uniform vec3 colour;
  // On the object's own axes, like everything here. Y is its north pole.
  uniform vec3 sunlight;
  uniform float height;
  varying vec3 vPosition;

  const float INNER = ${RINGS.inner.toFixed(4)};
  const float OUTER = ${RINGS.outer.toFixed(4)};

  /** The rings at a distance from the middle. Without their picture, only the main ones show. */
  vec4 readRings(float radius) {
    if (radius < INNER || radius > OUTER) return vec4(0.0);
    if (hasRings > 0.5) return texture2D(rings, vec2((radius - INNER) / (OUTER - INNER), 0.5));
    float thickness = radius < 1.24 || radius > 2.27 ? 0.0 : mix(0.25, 0.85, step(1.53, radius));
    return vec4(colour, thickness * (1.0 - 0.85 * step(1.95, radius) * step(radius, 2.03)));
  }
`

const bodyVertexShader = /* glsl */ `
  uniform float height;
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec2 vUv;

  void main() {
    vPosition = vec3(position.x, position.y * height, position.z);
    vNormal = vec3(normal.x, normal.y / height, normal.z);
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPosition, 1.0);
  }
`

const bodyFragmentShader = /* glsl */ `
  ${shared}
  uniform sampler2D relief;
  uniform sampler2D clouds;
  uniform sampler2D night;
  uniform float hasRelief;
  uniform float hasClouds;
  uniform float hasNight;
  uniform float isSun;
  uniform float isRinged;
  uniform float isEarth;
  uniform vec3 airColour;
  uniform float air;
  uniform float isLow;
  uniform vec3 eye;
  varying vec3 vNormal;
  varying vec2 vUv;

  void main() {
    vec3 up = normalize(vNormal);
    vec3 view = normalize(eye - vPosition);
    float facing = max(dot(up, view), 0.0);
    vec3 look = mix(colour, texture2D(surface, vUv).rgb, hasSurface);

    // The Sun is dimmer towards its edge.
    vec3 glowing = look * mix(0.55, 1.15, sqrt(facing));

    // The hills and craters lean the ground towards the Sun, or away from it.
    vec3 ground = up;
    if (hasRelief > 0.5) {
      vec3 lean = texture2D(relief, vUv).xyz * 2.0 - 1.0;
      vec3 east = normalize(cross(vec3(0.0, 1.0, 0.0), up) + vec3(1e-5, 0.0, 0.0));
      ground = normalize(east * lean.x + cross(up, east) * lean.y + up * lean.z);
    }

    float height = dot(up, sunlight);
    // Air scatters light a little way past the edge of the day.
    float reach = 0.03 + 0.09 * air;
    float light = clamp((dot(ground, sunlight) + reach) / (1.0 + reach), 0.0, 1.0);
    // No hill catches the Sun once it is well below the horizon.
    light *= smoothstep(-0.12, 0.02, height + reach * 0.5);
    if (isRinged > 0.5) {
      // Follow the light back towards the Sun, and see what part of the rings it came through.
      float along = -vPosition.y / sunlight.y;
      if (along > 0.0) light *= 1.0 - 0.8 * readRings(length((vPosition + sunlight * along).xz)).a;
    }

    float cover = 0.0;
    if (hasClouds > 0.5) {
      cover = smoothstep(0.08, 0.85, texture2D(clouds, vUv).r);
      // Each cloud's shadow falls a little way from it.
      vec3 aside = sunlight - up * height;
      vec3 eastward = normalize(cross(vec3(0.0, 1.0, 0.0), up) + vec3(1e-5, 0.0, 0.0));
      vec2 shift = vec2(dot(aside, eastward), dot(aside, cross(up, eastward))) * 0.0012;
      float shade = smoothstep(0.08, 0.85, texture2D(clouds, vUv + shift).r);
      look *= 1.0 - 0.45 * shade * (1.0 - cover);
    }
    // The sea is smooth enough to shine.
    float sea = isEarth * smoothstep(0.0, 0.06, look.b - look.r * 1.15) * (1.0 - cover);
    float shine = pow(max(dot(reflect(-sunlight, up), view), 0.0), 45.0) * sea * 0.55;
    look = mix(look, vec3(0.93, 0.95, 0.98), cover * 0.92);

    // Light that comes through a lot of air is redder.
    vec3 sunshine = mix(vec3(1.0), vec3(1.0, 0.72, 0.48), isEarth * (1.0 - smoothstep(0.0, 0.3, height)));
    // The night side is a little lighter than it should be, so that its shape can be made out.
    vec3 lit = look * (0.022 + 1.25 * light * sunshine) + shine * sunshine * light;
    if (hasNight > 0.5) {
      vec3 cities = texture2D(night, vUv).rgb;
      lit += cities * 1.5 * (1.0 - smoothstep(-0.16, 0.06, height)) * (1.0 - 0.75 * cover);
    }
    // Towards the edge there is more air to look through.
    // From a low orbit almost all of the ground is seen at a slant, and only the horizon is hazy.
    float haze = pow(1.0 - facing, mix(3.2, 4.5, isLow)) * air;
    vec3 hazy = mix(airColour, vec3(0.62, 0.8, 1.0), isLow * haze * 0.6);
    lit = mix(lit, hazy * (0.012 + 1.1 * smoothstep(-0.2, 0.45, height)), haze * mix(0.85, 0.75, isLow));

    gl_FragColor = vec4(mix(lit, glowing, isSun), 1.0);
    #include <colorspace_fragment>
  }
`

const airVertexShader = /* glsl */ `
  uniform float height;
  uniform float airReach;
  varying vec3 vPosition;

  void main() {
    vPosition = position * vec3(1.0, height, 1.0) * airReach;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPosition, 1.0);
  }
`

/** The air past the edge of a planet: the nearer to the ground the line of sight goes, the brighter. */
const airFragmentShader = /* glsl */ `
  uniform vec3 airColour;
  uniform vec3 sunlight;
  uniform vec3 eye;
  uniform float height;
  uniform float airReach;
  uniform float air;
  uniform float isLow;
  varying vec3 vPosition;

  void main() {
    // Made round, so that the planet's edge is always 1 from the middle.
    vec3 from = eye / vec3(1.0, height, 1.0);
    vec3 way = normalize(vPosition / vec3(1.0, height, 1.0) - from);
    // Looking up from inside the air, the nearest point is where the eye is.
    vec3 nearest = from - way * min(dot(from, way), 0.0);
    float above = (length(nearest) - 1.0) / (airReach - 1.0);
    float thickness = exp(-max(above, 0.0) * mix(5.0, 9.0, isLow)) * (1.0 - smoothstep(0.7, 1.0, above));
    // Near the ground it is almost white, and it gets bluer with height.
    vec3 tone = mix(airColour, vec3(0.62, 0.8, 1.0), isLow * thickness * thickness);
    float light = smoothstep(-0.25, 0.4, dot(normalize(nearest), sunlight));
    gl_FragColor = vec4(tone * thickness * light * air * mix(1.3, 1.05, isLow), 1.0);
    #include <colorspace_fragment>
  }
`

const ringsVertexShader = /* glsl */ `
  varying vec3 vPosition;

  void main() {
    // The geometry stands up, and the rings lie over the equator.
    vPosition = vec3(position.x, 0.0, -position.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(vPosition, 1.0);
  }
`

/** The planet's shadow: whether the way to the Sun goes through it, once it is made round. */
const shadowOnRings = /* glsl */ `
  float inShadow() {
    vec3 from = vPosition / vec3(1.0, height, 1.0);
    vec3 way = normalize(sunlight / vec3(1.0, height, 1.0));
    float along = dot(from, way);
    float miss = sqrt(max(dot(from, from) - along * along, 0.0));
    return along < 0.0 ? mix(0.04, 1.0, smoothstep(0.985, 1.015, miss)) : 1.0;
  }
`

const ringsFragmentShader = /* glsl */ `
  ${shared}
  ${shadowOnRings}
  uniform vec3 eye;

  void main() {
    vec4 ring = readRings(length(vPosition.xz));
    // Light that has to come through the rings is weaker than light they send back.
    float light = eye.y * sunlight.y > 0.0 ? 1.1 : 0.45;
    light *= inShadow();
    gl_FragColor = vec4(ring.rgb * light, ring.a);
    #include <colorspace_fragment>
  }
`

/** The faint rings of Jupiter, Uranus and Neptune. */
const thinRingsFragmentShader = /* glsl */ `
  uniform vec3 sunlight;
  uniform float height;
  varying vec3 vPosition;
  ${readThinRings}
  ${shadowOnRings}

  void main() {
    gl_FragColor = vec4(ringColour * inShadow(), readThinRings(length(vPosition.xz)));
    #include <colorspace_fragment>
  }
`

const glowVertexShader = /* glsl */ `
  varying vec2 vFromMiddle;
  void main() {
    vFromMiddle = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const glowFragmentShader = /* glsl */ `
  varying vec2 vFromMiddle;
  void main() {
    float fade = max(1.0 - length(vFromMiddle), 0.0);
    gl_FragColor = vec4(vec3(1.0, 0.5, 0.15) * 1.6 * fade * fade, 1.0);
    #include <colorspace_fragment>
  }
`

export type BodyUniforms = ReturnType<typeof makeUniforms>

/** The air as it really looks from a low orbit: a thin blue line. */
const LOW_REACH = 1.013

export const makeUniforms = (name: SolarBody, isBackdrop = false) => ({
  surface: { value: null as Texture | null },
  rings: { value: null as Texture | null },
  hasSurface: { value: 0 },
  hasRings: { value: 0 },
  relief: { value: null as Texture | null },
  clouds: { value: null as Texture | null },
  night: { value: null as Texture | null },
  hasRelief: { value: 0 },
  hasClouds: { value: 0 },
  hasNight: { value: 0 },
  airColour: { value: new Color(AIR[name]?.colour ?? '#000000') },
  air: { value: AIR[name]?.amount ?? 0 },
  airReach: { value: isBackdrop ? LOW_REACH : (AIR[name]?.reach ?? 1) },
  /** Whether it is seen from a satellite near it, and not from far off. */
  isLow: { value: isBackdrop ? 1 : 0 },
  isEarth: { value: name === 'Earth' ? 1 : 0 },
  colour: { value: new Color(BODY_COLOURS[name]) },
  sunlight: { value: new Vector3(0, 0, 1) },
  eye: { value: new Vector3(0, 0, 5) },
  height: { value: 1 - (FLATTENING[name] ?? 0) },
  isSun: { value: name === 'Sun' ? 1 : 0 },
  isRinged: { value: name === 'Saturn' ? 1 : 0 },
})

/** Any picture may be missing, while it loads or if it cannot be. */
export function showPictures(uniforms: BodyUniforms, pictures: GlobePictures) {
  const { surface, relief, clouds, night, rings } = pictures
  uniforms.surface.value = surface
  uniforms.hasSurface.value = surface ? 1 : 0
  uniforms.relief.value = relief
  uniforms.hasRelief.value = relief ? 1 : 0
  uniforms.clouds.value = clouds
  uniforms.hasClouds.value = clouds ? 1 : 0
  uniforms.night.value = night
  uniforms.hasNight.value = night ? 1 : 0
  uniforms.rings.value = rings
  uniforms.hasRings.value = rings ? 1 : 0
}

/** Lights the body from the Sun's direction. The shaders need it, and the camera, on its own axes. */
export function lightBody(
  uniforms: BodyUniforms,
  { sunlight, turn, ground }: Pick<DetailScene, 'sunlight' | 'turn' | 'ground'>,
  camera: Vector3,
) {
  // Behind a satellite, it is the Earth that is lit, on axes of its own and as far below as it really is.
  const back = (ground?.turn ?? turn).clone().invert()
  const eye = ground ? new Vector3(0, 1 / ground.radius, 0) : camera
  uniforms.sunlight.value.copy(sunlight).applyQuaternion(back)
  uniforms.eye.value.copy(eye).applyQuaternion(back)
}

interface Props {
  name: SolarBody
  uniforms: BodyUniforms
  group: RefObject<Group | null>
  glow?: RefObject<Mesh | null>
  /** Whether it is behind everything else, however near it really is. */
  isBackdrop?: boolean
}

/** The Sun, the Moon or a planet. Without its picture, it is a plain ball of its usual colour. */
export function BodyModel({ name, uniforms, group, glow, isBackdrop = false }: Props) {
  const body = useMemo(
    () => ({ uniforms, vertexShader: bodyVertexShader, fragmentShader: bodyFragmentShader }),
    [uniforms],
  )
  const air = useMemo(
    () => ({ uniforms, vertexShader: airVertexShader, fragmentShader: airFragmentShader }),
    [uniforms],
  )
  const rings = useMemo(
    () => ({ uniforms, vertexShader: ringsVertexShader, fragmentShader: ringsFragmentShader }),
    [uniforms],
  )
  return (
    <>
      <group ref={group}>
        {AIR[name] && (
          <mesh renderOrder={isBackdrop ? -3 : -1} frustumCulled={false}>
            <sphereGeometry args={[1, 128, 64]} />
            <shaderMaterial
              args={[air]}
              side={BackSide}
              blending={AdditiveBlending}
              transparent={!isBackdrop}
              depthTest={!isBackdrop}
              depthWrite={false}
            />
          </mesh>
        )}
        <mesh renderOrder={isBackdrop ? -2 : 0} frustumCulled={!isBackdrop}>
          <sphereGeometry args={[1, 256, 128]} />
          <shaderMaterial args={[body]} depthTest={!isBackdrop} depthWrite={!isBackdrop} />
        </mesh>
        {hasThinRings(name) && <ThinRings name={name} uniforms={uniforms} />}
        {name === 'Saturn' && (
          // Its shader lays it flat, so bounds worked out from its shape would be wrong.
          <mesh renderOrder={1} frustumCulled={false}>
            <ringGeometry args={[RINGS.inner, RINGS.outer, 160]} />
            <shaderMaterial args={[rings]} side={DoubleSide} transparent depthWrite={false} />
          </mesh>
        )}
      </group>
      {name === 'Sun' && glow && (
        <mesh ref={glow} scale={GLOW} renderOrder={1}>
          <planeGeometry args={[2, 2]} />
          <shaderMaterial
            args={[{ vertexShader: glowVertexShader, fragmentShader: glowFragmentShader }]}
            blending={AdditiveBlending}
            transparent
            depthWrite={false}
          />
        </mesh>
      )}
    </>
  )
}

function ThinRings({ name, uniforms }: { name: ThinRinged; uniforms: BodyUniforms }) {
  const look = useMemo(
    () => ({
      uniforms: { ...uniforms, ...makeRingUniforms(name) },
      vertexShader: ringsVertexShader,
      fragmentShader: thinRingsFragmentShader,
    }),
    [name, uniforms],
  )
  return (
    <mesh renderOrder={1} frustumCulled={false}>
      <ringGeometry args={ringShape(name)} />
      <shaderMaterial args={[look]} side={DoubleSide} transparent depthWrite={false} />
    </mesh>
  )
}
