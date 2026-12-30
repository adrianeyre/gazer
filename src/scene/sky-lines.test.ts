import { expect, test } from 'vitest'
import { LINES_DISTANCE } from './scene-space.ts'
import { COMPASS_LABELS, GRID_LABELS, GRID_LINES, HORIZON_LINE } from './sky-lines.ts'

test('the compass directions stand on the horizon, clockwise from true north', () => {
  expect(COMPASS_LABELS.map(({ text, azimuth, elevation }) => [text, azimuth, elevation])).toEqual([
    ['N', 0, 0],
    ['NE', 45, 0],
    ['E', 90, 0],
    ['SE', 135, 0],
    ['S', 180, 0],
    ['SW', 225, 0],
    ['W', 270, 0],
    ['NW', 315, 0],
  ])
})

test('the horizon line is level', () => {
  for (let index = 1; index < HORIZON_LINE.length; index += 3) expect(HORIZON_LINE[index]).toBe(0)
})

test('the grid is all above the horizon, at one distance', () => {
  for (let index = 0; index < GRID_LINES.length; index += 3) {
    const [x = NaN, y = NaN, z = NaN] = GRID_LINES.slice(index, index + 3)
    expect(y).toBeGreaterThanOrEqual(0)
    expect(Math.hypot(x, y, z)).toBeCloseTo(LINES_DISTANCE, 4)
  }
})

test('every grid label gives its own elevation', () => {
  expect(GRID_LABELS).toHaveLength(32)
  for (const { text, elevation } of GRID_LABELS) expect(text).toBe(`${elevation}°`)
})
