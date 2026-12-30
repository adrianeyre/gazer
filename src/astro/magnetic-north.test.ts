import { expect, test } from 'vitest'
import { magneticDeclination } from './magnetic-north.ts'

// From NOAA's test values for WMM2025.
test.each([
  ['2025-01-01', 0, 80, 0, 1.28],
  ['2025-01-01', 0, 0, 120, -0.16],
  ['2025-01-01', 0, -80, 240, 68.78],
  ['2025-01-01', 100, 80, 0, 0.85],
  ['2027-07-02T12:00:00Z', 0, 80, 0, 2.59],
  ['2027-07-02T12:00:00Z', 0, -80, 240, 68.49],
])('on %s, %d km above %d, %d, it is %d', (date, heightKm, latitude, longitude, expected) => {
  const found = magneticDeclination({ latitude, longitude, heightKm }, new Date(date))
  expect(Math.abs(found - expected)).toBeLessThan(0.011)
})
