import { expect, test } from 'vitest'
import { hasThinRings, makeRingUniforms, ringEdges, ringShape, THIN_RINGED } from './thin-rings.ts'

test('the three planets with faint rings have them, and Saturn has a picture of its own', () => {
  expect(THIN_RINGED.every(hasThinRings)).toBe(true)
  expect(hasThinRings('Saturn')).toBe(false)
  expect(hasThinRings('Mars')).toBe(false)
})

test('the outermost ring of each is as far out as it really is', () => {
  expect(ringEdges('Jupiter').outer).toBeCloseTo(2.55, 2)
  expect(ringEdges('Uranus').outer).toBeCloseTo(2, 2)
  expect(ringEdges('Neptune').outer).toBeCloseTo(2.54, 2)
})

test.each(THIN_RINGED)(
  'no ring of %s touches the planet or leaves the shape it is drawn on',
  (name) => {
    const [inner, outer] = ringShape(name)
    expect(inner).toBeGreaterThan(1)
    for (const { x: middle, y: half, z: amount } of makeRingUniforms(name).bands.value) {
      if (amount === 0) continue
      expect(middle - half).toBeGreaterThan(inner)
      expect(middle + half).toBeLessThan(outer)
    }
  },
)

test('the brightest ring of Uranus is Epsilon, the outermost', () => {
  const { bands } = makeRingUniforms('Uranus')
  const brightest = bands.value.toSorted((a, b) => b.z - a.z)[0]
  expect(brightest?.x).toBeCloseTo(51_149 / 25_559)
})
