import { describe, expect, test } from 'vitest'
import { distanceKm } from '../../astro/great-circle.ts'
import { samplePositions } from '../../astro/random.fixture.ts'
import { gridSquareCentre, isGridSquare, queryRadiusNm, toGridSquare } from './grid-square.ts'

const POSITIONS = samplePositions(5000)

describe('toGridSquare', () => {
  test('gives every position a valid square that contains it', () => {
    for (const position of POSITIONS) {
      const square = toGridSquare(position)
      expect(isGridSquare(square)).toBe(true)
      expect(toGridSquare(gridSquareCentre(square))).toBe(square)
      // Near a pole a square is a wedge, so its furthest corner is a little further out.
      expect(distanceKm(position, gridSquareCentre(square))).toBeLessThan(22)
    }
  })

  test('makes squares about 25 km wide and tall at any latitude', () => {
    for (let latitude = -89.8875; latitude < 90; latitude += 0.225) {
      const { row, column } = parts(toGridSquare({ latitude, longitude: 0 }))
      const next = gridSquareCentre(squareAt(row, column === 0 ? 1 : column - 1))
      const centre = gridSquareCentre(squareAt(row, column))
      const degreesWide = Math.abs(centre.longitude - next.longitude)
      const widthKm = (degreesWide / 360) * 40_030 * Math.cos((centre.latitude * Math.PI) / 180)
      expect(widthKm).toBeGreaterThan(23)
      expect(widthKm).toBeLessThan(27.5)
    }
  })

  test('gives positions in the same square the same identifier, with nothing finer in it', () => {
    const square = toGridSquare({ latitude: 51.5007, longitude: -0.1246 })
    expect(square).toBe('628-499')
    expect(toGridSquare({ latitude: 51.4, longitude: 0.17 })).toBe(square)

    const centre = gridSquareCentre(square)
    const identifiers = new Set<string>()
    for (let north = -0.112; north <= 0.112; north += 0.016) {
      for (let east = -0.179; east <= 0.179; east += 0.0179) {
        identifiers.add(
          toGridSquare({ latitude: centre.latitude + north, longitude: centre.longitude + east }),
        )
      }
    }
    expect([...identifiers]).toEqual([square])
  })

  test('treats 180 degrees east and west as one line, with a different square on each side', () => {
    expect(at(180)).toBe(at(-180))
    expect(at(179.999)).not.toBe(at(-179.999))
  })

  test.each([
    [91, 0],
    [-90.001, 0],
    [0, 180.001],
    [Number.NaN, 0],
    [0, Number.POSITIVE_INFINITY],
  ])('refuses latitude %s, longitude %s', (latitude, longitude) => {
    expect(() => toGridSquare({ latitude, longitude })).toThrow(RangeError)
  })
})

describe('isGridSquare', () => {
  test.each(['0-0', '0-2', '799-0', '400-1600'])('accepts %s', (identifier) => {
    expect(isGridSquare(identifier)).toBe(true)
  })

  test.each([
    '',
    '628',
    '628-',
    '-1-0',
    '800-0', // one row too many
    '0-3', // the row at the pole has only 3 columns
    '400-1602',
    '0628-498', // a second name for a real square
    '628-0498',
    '628.5-498',
    '628-498 ',
    '628-498\n',
    ' 628-498',
    '6e2-498',
    '51.5,-0.12',
    '628-498-1',
  ])('rejects %j', (identifier) => {
    expect(isGridSquare(identifier)).toBe(false)
  })
})

describe('queryRadiusNm', () => {
  test('covers 100 km in every direction from anywhere in the square', () => {
    for (const position of POSITIONS) {
      const square = toGridSquare(position)
      const radiusKm = queryRadiusNm(square, 'sky') * 1.852
      expect(radiusKm).toBeGreaterThanOrEqual(distanceKm(gridSquareCentre(square), position) + 100)
      // Not so wide that it wastes much of the answer.
      expect(radiusKm).toBeLessThan(126)
    }
  })

  test('is the most AvioADSB allows for the Globe View', () => {
    expect(queryRadiusNm(toGridSquare({ latitude: 51.5, longitude: 0 }), 'globe')).toBe(100)
  })
})

test('distanceKm matches a known distance', () => {
  const london = { latitude: 51.5, longitude: 0 }
  const paris = { latitude: 48.85, longitude: 2.35 }
  expect(distanceKm(london, paris)).toBeCloseTo(338.6, 0)
  expect(
    distanceKm({ latitude: 0, longitude: 179.5 }, { latitude: 0, longitude: -179.5 }),
  ).toBeCloseTo(111.2, 0)
})

function at(longitude: number) {
  return toGridSquare({ latitude: 10, longitude })
}

function parts(square: string) {
  const [row = -1, column = -1] = square.split('-').map(Number)
  return { row, column }
}

function squareAt(row: number, column: number) {
  const identifier = `${row}-${column}`
  if (!isGridSquare(identifier)) throw new Error(`No square ${identifier}`)
  return identifier
}
