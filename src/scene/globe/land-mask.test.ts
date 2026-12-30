import { expect, test } from 'vitest'
import { readLandMap } from '../../data/landmarks/shapes.fixture.ts'
import { boxAroundRings } from './land-mask.ts'

const { shapes } = readLandMap()
const boxOf = (id: string) => boxAroundRings(shapes.get(id)?.rings ?? [])

test('the box round a land across the 180 degree line stays narrow', () => {
  const fiji = boxOf('FJ')
  expect(fiji.east).toBeGreaterThan(180)
  expect(fiji.east - fiji.west).toBeLessThan(10)
  const lesotho = boxOf('LS')
  expect(lesotho.west).toBeGreaterThan(26)
  expect(lesotho.east).toBeLessThan(30)
})
