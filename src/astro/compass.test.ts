import { expect, test } from 'vitest'
import { nearestCompassPoint } from './compass.ts'

test.each([
  [0, 'N'],
  [22, 'N'],
  [23, 'NE'],
  [90, 'E'],
  [180, 'S'],
  [270, 'W'],
  [337, 'NW'],
  [338, 'N'],
  [359.9, 'N'],
])('%s degrees is nearest to %s', (azimuth, short) => {
  expect(nearestCompassPoint(azimuth).short).toBe(short)
})
