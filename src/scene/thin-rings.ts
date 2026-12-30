import { Color, Vector3 } from 'three'
import type { SolarBody } from '../astro/orbits.ts'

interface Band {
  /** Its edges, in kilometres from the middle of the planet. */
  from: number
  to: number
  /** How much of it shows, from 0 to 1. */
  amount: number
}
interface Rings {
  /** How far the planet's equator is from its middle, in kilometres (NASA's fact sheets). */
  radius: number
  colour: string
  bands: readonly Band[]
}

const narrow = (at: number, width: number, amount: number): Band => ({
  from: at - width / 2,
  to: at + width / 2,
  amount,
})

/**
 * Every ring where it really is, and as wide. The sources are in `docs/ATTRIBUTION.md`. Really they
 * are as dark as charcoal or as thin as smoke, and few cameras have ever seen them, so each is drawn
 * far brighter than it is, but in the right order: the brightest of a planet's rings is the brightest
 * here. Saturn's have a picture instead.
 */
const RINGS = {
  Jupiter: {
    radius: 71_492,
    colour: '#d9a884',
    bands: [
      { from: 92_000, to: 122_500, amount: 0.04 },
      { from: 122_500, to: 129_000, amount: 0.34 },
      { from: 129_000, to: 182_000, amount: 0.05 },
    ],
  },
  Uranus: {
    radius: 25_559,
    colour: '#c3ccd4',
    bands: [
      { from: 37_850, to: 41_350, amount: 0.07 },
      narrow(41_837, 2, 0.35),
      narrow(42_234, 3, 0.4),
      narrow(42_570, 3, 0.4),
      narrow(44_718, 7, 0.6),
      narrow(45_661, 9, 0.55),
      narrow(47_175, 2, 0.4),
      narrow(47_627, 4, 0.6),
      narrow(48_300, 5, 0.55),
      narrow(50_023, 2, 0.18),
      narrow(51_149, 96, 1),
    ],
  },
  Neptune: {
    radius: 24_764,
    colour: '#d3bfb6',
    bands: [
      { from: 40_900, to: 42_900, amount: 0.14 },
      narrow(53_200, 113, 0.55),
      { from: 53_200, to: 57_200, amount: 0.08 },
      narrow(57_200, 100, 0.2),
      narrow(62_932, 50, 0.75),
    ],
  },
} satisfies Partial<Record<SolarBody, Rings>>

export type ThinRinged = keyof typeof RINGS
export const THIN_RINGED = ['Jupiter', 'Uranus', 'Neptune'] as const satisfies ThinRinged[]
export const hasThinRings = (name: SolarBody): name is ThinRinged => name in RINGS

const MOST_BANDS = Math.max(...THIN_RINGED.map((name) => RINGS[name].bands.length))

/** The inner and outer edge of all of a planet's rings, in its radius. */
export function ringEdges(name: ThinRinged): { inner: number; outer: number } {
  const { radius, bands } = RINGS[name]
  return {
    inner: Math.min(...bands.map(({ from }) => from)) / radius,
    outer: Math.max(...bands.map(({ to }) => to)) / radius,
  }
}

/** For the geometry. The outermost ring can be drawn wider than it is, so it needs room. */
export function ringShape(name: ThinRinged): [inner: number, outer: number, segments: number] {
  const { inner, outer } = ringEdges(name)
  return [inner * 0.98, outer * 1.04, 192]
}

/** What `readThinRings` needs. */
export function makeRingUniforms(name: ThinRinged) {
  const { radius, colour, bands } = RINGS[name]
  return {
    ringColour: { value: new Color(colour) },
    /** For each, how far out its middle is, half its width and how much of it shows. */
    bands: {
      value: Array.from({ length: MOST_BANDS }, (_, index) => {
        const band: Band | undefined = bands[index]
        if (!band) return new Vector3()
        const { from, to, amount } = band
        return new Vector3((from + to) / 2 / radius, (to - from) / 2 / radius, amount)
      }),
    },
  }
}

export const readThinRings = /* glsl */ `
  uniform vec3 ringColour;
  uniform vec3 bands[${MOST_BANDS}];

  /** How much of the rings shows at a distance from the middle. */
  float readThinRings(float radius) {
    float pixel = fwidth(radius);
    float gaps = 1.0;
    for (int i = 0; i < ${MOST_BANDS}; i++) {
      // Most are far narrower than a pixel, and would come and go if they were not drawn as wide as one.
      float reach = max(bands[i].y, pixel * 0.6);
      float cover = 1.0 - smoothstep(reach - pixel * 0.5, reach + pixel * 0.5, abs(radius - bands[i].x));
      gaps *= 1.0 - bands[i].z * cover;
    }
    // From far away, lines this wide would run together into one bright disc.
    return (1.0 - gaps) * min(1.0, 0.045 / pixel);
  }
`

/** For the views that draw planets small, without shadows. */
export const thinRingsFragmentShader = /* glsl */ `
  ${readThinRings}
  varying vec3 vPosition;

  void main() {
    gl_FragColor = vec4(ringColour * 0.8, readThinRings(length(vPosition.xy)));
    #include <colorspace_fragment>
  }
`
