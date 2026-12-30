import { createRef } from 'react'
import { Color, type Mesh } from 'three'
import { BODY_COLOURS } from '../body-colours.ts'
import { makeRingUniforms, ringShape, THIN_RINGED, thinRingsFragmentShader } from '../thin-rings.ts'
import { RINGS, ringsFragmentShader } from './solar-shaders.ts'

/** The rings of every planet that has some, for the views that draw planets small. */
export const makeRings = () => [
  {
    name: 'Saturn' as const,
    mesh: createRef<Mesh>(),
    shape: [RINGS.inner, RINGS.outer, 96] satisfies [number, number, number],
    uniforms: { colour: { value: new Color(BODY_COLOURS.Saturn) } },
    fragmentShader: ringsFragmentShader,
  },
  ...THIN_RINGED.map((name) => ({
    name,
    mesh: createRef<Mesh>(),
    shape: ringShape(name),
    uniforms: makeRingUniforms(name),
    fragmentShader: thinRingsFragmentShader,
  })),
]
