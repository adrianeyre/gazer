import { expect, test } from 'vitest'
import { distanceKm, travel } from './great-circle.ts'
import { createRandom, samplePositions } from './random.fixture.ts'

test('travelling gets as far as it should, in the right direction', () => {
  const random = createRandom()
  for (const from of samplePositions(500)) {
    const km = random() * 100
    expect(distanceKm(from, travel(from, random() * 360, km))).toBeCloseTo(km, 4)
  }
  const greenwich = { latitude: 51.4779, longitude: 0 }
  expect(travel(greenwich, 0, 111.195).latitude).toBeCloseTo(52.4779, 3)
  expect(travel(greenwich, 90, 10).longitude).toBeCloseTo(0.1444, 3)
  expect(travel(greenwich, 270, 10).longitude).toBeCloseTo(-0.1444, 3)
})
