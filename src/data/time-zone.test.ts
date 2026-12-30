import { describe, expect, test } from 'vitest'
import { deviceTimeZone, fromWallTime, timeZoneOf, toWallTime } from './time-zone.ts'

describe('the time zone of a place', () => {
  test.each([
    ['London', 51.51, -0.13, 'Europe/London'],
    ['New York', 40.71, -74.01, 'America/New_York'],
    ['Tokyo', 35.69, 139.69, 'Asia/Tokyo'],
    ['Kathmandu', 27.7, 85.32, 'Asia/Kathmandu'],
    ['Sydney', -33.87, 151.21, 'Australia/Sydney'],
  ])('%s', (_, latitude, longitude, timeZone) => {
    expect(timeZoneOf({ latitude, longitude })).toBe(timeZone)
  })

  test('there is one even at sea and at the poles', () => {
    for (const latitude of [-90, 0, 90]) {
      expect(() => toWallTime(0, timeZoneOf({ latitude, longitude: -150 }))).not.toThrow()
    }
  })

  test('goes by what the place says, if that is a real one', () => {
    const place = { latitude: 51.51, longitude: -0.13 }
    expect(timeZoneOf({ ...place, timeZone: 'Asia/Tokyo' })).toBe('Asia/Tokyo')
    expect(timeZoneOf({ ...place, timeZone: 'Middle/Earth' })).toBe('Europe/London')
  })
})

const wall = (text: string) => {
  const [year = NaN, month = NaN, day = NaN, hour = NaN, minute = NaN] = text
    .split(/[- :]/)
    .map(Number)
  return { year, month, day, hour, minute, second: 0 }
}
/** When clocks in London say this. */
const london = (text: string) => new Date(fromWallTime(wall(text), 'Europe/London')).toJSON()

describe('what clocks say', () => {
  test.each([
    ['Europe/London', '2026-12-29 18:42', '2026-12-29T18:42:00Z'],
    ['Asia/Kathmandu', '2026-12-30 00:27', '2026-12-29T18:42:00Z'],
    ['America/New_York', '2026-07-01 00:00', '2026-07-01T04:00:00Z'],
    ['Pacific/Auckland', '1969-07-21 08:17', '1969-07-20T20:17:00Z'],
  ])('in %s, both ways', (timeZone, text, time) => {
    expect(toWallTime(Date.parse(time), timeZone)).toEqual(wall(text))
    expect(fromWallTime(wall(text), timeZone)).toBe(Date.parse(time))
  })

  test('on the nights when they change in London', () => {
    // Said twice, so it is the first.
    expect(london('2026-10-25 01:30')).toBe('2026-10-25T00:30:00.000Z')
    expect(london('2026-10-25 02:30')).toBe('2026-10-25T02:30:00.000Z')
    // Never said, so it is an hour later on the clock.
    expect(london('2026-03-29 01:30')).toBe('2026-03-29T01:30:00.000Z')
    expect(london('2026-03-29 02:30')).toBe('2026-03-29T01:30:00.000Z')
  })

  test('a day past the end of the month is in the next, and an early year stays early', () => {
    expect(new Date(fromWallTime(wall('2026-12-32 00:00'), 'UTC')).toJSON()).toBe(
      '2027-01-01T00:00:00.000Z',
    )
    expect(new Date(fromWallTime(wall('0020-01-01 00:00'), 'UTC')).getUTCFullYear()).toBe(20)
  })

  test('without a zone, they are the device’s', () => {
    const now = Date.now()
    expect(toWallTime(now)).toEqual(toWallTime(now, deviceTimeZone()))
  })
})
