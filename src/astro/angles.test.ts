import { expect, test } from 'vitest'
import { wrapDegrees } from './angles.ts'

test.each([
  [0, 0],
  [360, 0],
  [-90, 270],
  [725, 5],
  [-1e-20, 0],
])('wraps %s degrees to %s', (degrees, expected) => {
  expect(wrapDegrees(degrees)).toBe(expected)
})
