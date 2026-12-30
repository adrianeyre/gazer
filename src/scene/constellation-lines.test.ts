import { expect, test } from 'vitest'
import { CONSTELLATIONS } from '../data/catalogs/constellations.ts'
import {
  constellationMagnitude,
  PIECE_DISTANCES,
  PIECE_MAGNITUDES,
  PIECE_POSITIONS,
  PIECES,
} from './constellation-lines.ts'

test('each piece has two ends, with a position, distances and a magnitude for both', () => {
  expect(PIECES.length).toBeGreaterThan(600)
  expect(PIECE_POSITIONS).toHaveLength(PIECES.length * 6)
  expect(PIECE_DISTANCES).toHaveLength(PIECES.length * 4)
  expect(PIECE_MAGNITUDES).toHaveLength(PIECES.length * 2)
  for (const values of [PIECE_POSITIONS, PIECE_DISTANCES, PIECE_MAGNITUDES]) {
    expect(values.every(Number.isFinite)).toBe(true)
  }
})

const magnitudeOf = (id: string) => {
  const found = CONSTELLATIONS.find((item) => item.id === id)
  return found ? constellationMagnitude(found) : NaN
}

test('a constellation counts as Visible once half of its stars are', () => {
  // Orion is much easier to see than Mensa, the faintest of all.
  expect(magnitudeOf('Ori')).toBeLessThan(4.5)
  expect(magnitudeOf('Men')).toBeGreaterThan(5)
})
