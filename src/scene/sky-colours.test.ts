import { describe, expect, test } from 'vitest'
import css from '../index.css?raw'
import { ON_SKY } from '../ui/readable.ts'
import { skyColours, type SkyColours } from './sky-colours.ts'

const KEYS = ['zenith', 'horizon', 'glow', 'ground'] as const
const hex = (colours: SkyColours) => KEYS.map((key) => `#${colours[key].getHexString()}`)
const light = ({ r, g, b }: { r: number; g: number; b: number }) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b
const glow = (sun: number) => light(skyColours(sun).glow)

describe('the sky colours', () => {
  test.each([
    ['night', -18, ['#040712', '#0e1830', '#000000', '#04060a']],
    ['nautical twilight', -12, ['#070e26', '#1a2b52', '#2b1a1c', '#06090f']],
    ['civil twilight', -6, ['#142650', '#3c5482', '#8a4a30', '#0a0f17']],
    ['sunset', 0, ['#2c5490', '#8093ab', '#c0703a', '#1a1f22']],
    ['golden hour', 6, ['#2f6ab2', '#86aecf', '#8a6030', '#2a322c']],
    ['day', 15, ['#2a68b8', '#7fb2dc', '#000000', '#344034']],
  ])('at %s, with the Sun at %s degrees', (_, sun, expected) => {
    expect(hex(skyColours(sun))).toEqual(expected)
  })

  test('stay the same through the night and through the day', () => {
    expect(hex(skyColours(-90))).toEqual(hex(skyColours(-18)))
    expect(hex(skyColours(90))).toEqual(hex(skyColours(15)))
  })

  test('never jump', () => {
    for (let sun = -20; sun < 20; sun += 0.1) {
      const before = skyColours(sun)
      const after = skyColours(sun + 0.1)
      for (const key of KEYS) {
        for (const part of ['r', 'g', 'b'] as const) {
          expect(Math.abs(after[key][part] - before[key][part])).toBeLessThan(0.01)
        }
      }
    }
  })

  test('the glow is strongest at sunset, and there is none at night or by day', () => {
    expect(glow(0)).toBeGreaterThan(glow(-6))
    expect(glow(0)).toBeGreaterThan(glow(6))
    expect(glow(-18)).toBe(0)
    expect(glow(15)).toBe(0)
  })

  test('the ground is always darker than the sky above it', () => {
    for (let sun = -20; sun <= 20; sun += 1) {
      const { horizon, ground } = skyColours(sun)
      expect(light(ground)).toBeLessThan(light(horizon) / 2)
    }
  })
})

test('text over the sky is readable on any colour, even pure white', () => {
  const night = /--color-night: #(\w{6})/.exec(css)?.[1]
  const opacity = Number(/\bbg-night\/(\d+)\b/.exec(ON_SKY)?.[1]) / 100
  expect(ON_SKY).toContain('text-white')

  // What the browser shows for the backing over white, as WCAG measures it.
  const [r = NaN, g = NaN, b = NaN] = [0, 2, 4].map((start) => {
    const part = parseInt(night?.slice(start, start + 2) ?? '', 16) / 255
    const shown = part * opacity + (1 - opacity)
    return shown <= 0.04045 ? shown / 12.92 : ((shown + 0.055) / 1.055) ** 2.4
  })
  const contrast = 1.05 / (light({ r, g, b }) + 0.05)
  expect(contrast).toBeGreaterThan(4.5)
})
