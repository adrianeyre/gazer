import { expect, test } from 'vitest'
import { NAMED_STARS, STARS } from '../data/catalogs/stars.ts'
import { NARROWEST_FIELD_OF_VIEW, WIDEST_FIELD_OF_VIEW } from './look-direction.ts'
import { faintestDrawn, faintestNamed, faintestRing, starColour } from './star-looks.ts'

const faintest = (stars: readonly { magnitude: number }[]) =>
  Math.max(...stars.map(({ magnitude }) => magnitude))

test('fainter stars and names are left out of a wide view and all there in a close one', () => {
  expect(faintestDrawn(WIDEST_FIELD_OF_VIEW)).toBeLessThan(5.5)
  expect(faintestDrawn(30)).toBeGreaterThanOrEqual(faintest(STARS))
  expect(faintestNamed(WIDEST_FIELD_OF_VIEW)).toBeLessThan(1.5)
  expect(faintestNamed(30)).toBeGreaterThan(faintest(NAMED_STARS))
})

test('no star has its name written without being drawn itself', () => {
  for (let view = NARROWEST_FIELD_OF_VIEW; view <= WIDEST_FIELD_OF_VIEW; view += 1) {
    expect(faintestNamed(view)).toBeLessThan(faintestRing(view))
    expect(faintestRing(view)).toBeLessThan(faintestDrawn(view))
  }
})

test('stars go from blue, through white, to orange', () => {
  const rigel = starColour(-0.03)
  expect(rigel.b).toBeGreaterThan(rigel.r)
  const betelgeuse = starColour(1.5)
  expect(betelgeuse.r).toBeGreaterThan(betelgeuse.b)
  expect(starColour(0.3).getHexString()).toBe('ffffff')
  // Past either end, the colour stays the same.
  expect(starColour(-1).equals(starColour(-0.3))).toBe(true)
  expect(starColour(4).equals(starColour(2))).toBe(true)
  // Halfway between two steps is a blend.
  const blend = starColour(1.25)
  expect(blend.b).toBeLessThan(starColour(1).b)
  expect(blend.b).toBeGreaterThan(starColour(1.5).b)
})
