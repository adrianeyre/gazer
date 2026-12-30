import { describe, expect, test } from 'vitest'
import { formatPosition, parseCoordinates } from './coordinates.ts'

describe('parseCoordinates', () => {
  test.each([
    ['51.48, -0.01', 51.48, -0.01],
    ['51.48,-0.01', 51.48, -0.01],
    ['  51.48   -0.01 ', 51.48, -0.01],
    ['51.48; -0.01', 51.48, -0.01],
    ['+51.48, +0.01', 51.48, 0.01],
    ['51.48, −0.01', 51.48, -0.01], // a true minus sign, as some websites use
    ['51.48N 0.01W', 51.48, -0.01],
    ['51.48n0.01w', 51.48, -0.01],
    ['51.48° N, 0.01° W', 51.48, -0.01],
    ['0.01 W, 51.48 N', 51.48, -0.01],
    ['33.87 S, 151.2 E', -33.87, 151.2],
    ['51°28\'40"N 0°0\'5"W', 51.477778, -0.001389],
    ['51° 28′ 40″ N, 0° 0′ 5″ W', 51.477778, -0.001389],
    ["-0°30', 10°15'", -0.5, 10.25],
    ['90, 180', 90, 180],
    ['-90, -180', -90, -180],
    ['0 0', 0, 0],
  ])('reads %j', (text, latitude, longitude) => {
    const parsed = parseCoordinates(text)
    if ('problem' in parsed) throw new Error(parsed.problem)
    expect(parsed.position.latitude).toBeCloseTo(latitude, 5)
    expect(parsed.position.longitude).toBeCloseTo(longitude, 5)
  })

  test.each([
    ['', /Type a latitude and a longitude/],
    ['   ', /Type a latitude and a longitude/],
    ['London', /don’t look like coordinates/],
    ['51.48', /don’t look like coordinates/],
    ['5148', /don’t look like coordinates/],
    ['51,48, 0,01', /dots for decimals/],
    ['1, 2, 3', /don’t look like coordinates/],
    ['1e1, 5', /don’t look like coordinates/],
    ['NaN, NaN', /don’t look like coordinates/],
    ['90.01, 0', /latitude must be between -90 and 90/],
    ['151.2, -33.87', /comes before the longitude/],
    ['0, 180.5', /longitude must be between -180 and 180/],
    ['51 N, 52 N', /one latitude .* and one longitude/],
    ['1 E, 2 W', /one latitude .* and one longitude/],
    ['-51 S, 1 E', /minus sign or a letter/],
    ["51°75', 0", /less than 60/],
  ])('explains what is wrong with %j', (text, problem) => {
    const parsed = parseCoordinates(text)
    expect('problem' in parsed && parsed.problem).toMatch(problem)
  })
})

test('formatPosition writes hemispheres instead of signs', () => {
  expect(formatPosition({ latitude: 51.4779, longitude: -0.0115 })).toBe('51.48° N, 0.01° W')
  expect(formatPosition({ latitude: -33.87, longitude: 151.2 }, 1)).toBe('33.9° S, 151.2° E')
})
