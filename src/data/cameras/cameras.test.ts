import { describe, expect, test } from 'vitest'
import { goesUrl, playerUrl, STREAMS, watchUrl } from './addresses.ts'
import { CAMERAS, findCamera, listCameras } from './cameras.ts'
import { OLD_AFTER, recentScans } from './goes-times.ts'

const at = (time: string) => Date.parse(time)

describe('which satellites have an Onboard Camera', () => {
  test.each([
    [25544, 'iss'],
    [60133, 'goes-19'],
    [51850, 'goes-18'],
  ])('%i does', (catalogueNumber, name) => {
    expect(findCamera(catalogueNumber, false)?.name).toBe(name)
  })

  // Another module of the ISS, GOES-16, GOES-17 and Hubble.
  test.each([49_044, 41_866, 43_226, 20_580])('%i does not', (catalogueNumber) => {
    expect(findCamera(catalogueNumber, false)).toBeUndefined()
  })

  test('Kid mode has the pictures, and not the video', () => {
    expect(listCameras(false)).toEqual(CAMERAS)
    expect(listCameras(true).map(({ name }) => name)).toEqual(['goes-19', 'goes-18'])
    expect(findCamera(25544, true)).toBeUndefined()
  })
})

test('the player is only ever at the address that stores less', () => {
  expect(new URL(playerUrl('inside')).origin).toBe('https://www.youtube-nocookie.com')
  expect(playerUrl('forward')).toContain(`/embed/${STREAMS.forward}?`)
  expect(watchUrl('forward')).toContain(STREAMS.forward)
})

describe('the pictures', () => {
  test('are named after the time of their scan, in UTC, by the day of the year', () => {
    expect(goesUrl('goes-19', 678, at('2026-12-29T20:40:00Z'))).toBe(
      'https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/20263632040_GOES19-ABI-FD-GEOCOLOR-678x678.jpg',
    )
    expect(goesUrl('goes-18', 1808, at('2027-01-01T00:00:00Z'))).toContain('/20270010000_GOES18-')
    expect(goesUrl('goes-18', 1808, at('2028-12-31T23:50:00Z'))).toContain('/20283662350_GOES18-')
  })

  test('have one name that is always the latest', () => {
    expect(goesUrl('goes-18', 1808)).toBe(
      'https://cdn.star.nesdis.noaa.gov/GOES18/ABI/FD/GEOCOLOR/1808x1808.jpg',
    )
  })

  test('are looked for from the last scan that NOAA should have published, back for an hour', () => {
    const now = at('2026-12-29T18:04:00Z')
    const scans = recentScans(now)
    expect(scans.map((scan) => new Date(scan).toISOString().slice(11, 16))).toEqual([
      '17:40',
      '17:30',
      '17:20',
      '17:10',
    ])
    expect(scans.every((scan) => now - scan <= OLD_AFTER)).toBe(true)
  })
})
