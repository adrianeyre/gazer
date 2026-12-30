import { describe, expect, test } from 'vitest'
import { distanceKm } from '../../astro/great-circle.ts'
import type { Place } from '../../astro/place.ts'
import { estimatePlace, opacityAt, updateTracks, type AircraftTracks } from './aircraft-track.ts'
import { makeAircraft } from './aircraft.fixture.ts'
import type { Aircraft } from './aircraft.ts'
// Recorded on 2026-12-29 and cut to three aircraft. Data: AvioADSB (CC BY-NC 4.0).
import RECORDED from './tracks.fixture.json'

const START = new Date('2026-12-29T12:00:00.000Z').getTime()
const SECOND = 1000
const FRAME = 1000 / 60
const EMPTY: AircraftTracks = new Map()

function only(tracks: AircraftTracks) {
  const [track] = tracks.values()
  if (!track || tracks.size !== 1) throw new Error(`There are ${tracks.size} tracks`)
  return track
}

describe('against recorded tracks', () => {
  const RECORDINGS = Object.fromEntries(
    Object.entries(RECORDED).map(([name, rows]) => [
      name,
      rows.map(
        ([seconds = NaN, latitude = NaN, longitude = NaN, altitude, speed, track, rate]) => ({
          time: START + seconds * SECOND,
          aircraft: makeAircraft({
            latitude,
            longitude,
            barometricAltitudeFeet: altitude ?? null,
            groundSpeedKnots: speed ?? null,
            trackDegrees: track ?? null,
            verticalRateFeetPerMinute: rate ?? null,
          }),
        }),
      ),
    ]),
  )

  // The most an estimate may be out after 30 and 60 seconds, in km over the ground, then in height.
  // The cruising aircraft had just levelled off, so its height is out by up to a minute's climb.
  // The turning aircraft was circling to land at Heathrow. A straight line cannot follow a turn.
  test.each([
    ['cruising', 0.15, 0.25, 0.35],
    ['climbing', 0.6, 1.6, 0.4],
    ['turning', 2, 6.5, 0.4],
  ])('a %s aircraft is within %d km after 30 s and %d km after 60 s', (name, near, far, height) => {
    const reports = RECORDINGS[name] ?? []
    expect(reports.length).toBeGreaterThan(25)
    let compared = 0
    for (const { time, aircraft } of reports) {
      const track = only(updateTracks(EMPTY, [aircraft], time))
      for (const later of reports) {
        const seconds = (later.time - time) / SECOND
        if (seconds <= 0 || seconds > 62) continue
        const estimate = estimatePlace(track, later.time)
        expect(distanceKm(estimate, later.aircraft)).toBeLessThan(seconds <= 32 ? near : far)
        const realHeight = (later.aircraft.barometricAltitudeFeet ?? NaN) * 0.0003048
        expect(Math.abs(estimate.heightKm - realHeight)).toBeLessThan(height)
        compared += 1
      }
    }
    expect(compared).toBeGreaterThan(80)
  })

  test('the cruising aircraft moves evenly in every frame, through updates a minute apart', () => {
    const reports = (RECORDINGS.cruising ?? []).filter((_, index) => index % 4 === 0)
    let tracks = EMPTY
    /** How far it moved in each frame, as a share of how far it flies in one. */
    const moves: number[] = []
    let before: Place | undefined
    reports.forEach(({ time, aircraft }, index) => {
      tracks = updateTracks(tracks, [aircraft], time)
      const end = reports[index + 1]?.time ?? time
      const perFrame = ((aircraft.groundSpeedKnots ?? NaN) * 1.852 * FRAME) / 3_600_000
      for (let now = time; now < end; now += FRAME) {
        const place = estimatePlace(only(tracks), now)
        if (before) moves.push(distanceKm(before, place) / perFrame)
        before = place
      }
    })
    expect(moves.length).toBeGreaterThan(20_000)
    expect(Math.min(...moves)).toBeGreaterThan(0.5)
    expect(Math.max(...moves)).toBeLessThan(1.5)
  })
})

describe('between updates', () => {
  test('an aircraft moves by its speed, direction and climb rate', () => {
    const aircraft = makeAircraft({ groundSpeedKnots: 360, verticalRateFeetPerMinute: 2000 })
    const track = only(updateTracks(EMPTY, [aircraft], START))
    const place = estimatePlace(track, START + 60 * SECOND)
    // 360 knots is 6 nautical miles a minute.
    expect(distanceKm(aircraft, place)).toBeCloseTo(6 * 1.852, 3)
    expect(place.latitude).toBeCloseTo(aircraft.latitude, 2)
    expect(place.longitude).toBeGreaterThan(0.1)
    expect(place.heightKm).toBeCloseTo(37_000 * 0.0003048, 6)
  })

  test('the age of a position is allowed for', () => {
    const old = only(updateTracks(EMPTY, [makeAircraft({ positionAgeSeconds: 20 })], START))
    const fresh = only(updateTracks(EMPTY, [makeAircraft()], START - 20 * SECOND))
    expect(estimatePlace(old, START)).toEqual(estimatePlace(fresh, START))
  })

  test.each<[string, Partial<Aircraft>]>([
    ['speed', { groundSpeedKnots: null }],
    ['direction', { trackDegrees: null, headingDegrees: null }],
  ])('an aircraft with no %s stays put', (_, changes) => {
    const aircraft = makeAircraft({ ...changes, verticalRateFeetPerMinute: 1000 })
    const track = only(updateTracks(EMPTY, [aircraft], START))
    expect(estimatePlace(track, START + 60 * SECOND)).toEqual(estimatePlace(track, START))
    expect(estimatePlace(track, START)).toMatchObject({ latitude: 51.4779, longitude: 0 })
  })

  test('the way the nose points stands in for a missing track', () => {
    const aircraft = makeAircraft({ trackDegrees: null, headingDegrees: 0 })
    const place = estimatePlace(only(updateTracks(EMPTY, [aircraft], START)), START + 60 * SECOND)
    expect(place.latitude).toBeGreaterThan(51.5)
  })

  test('an aircraft that was landing does not go underground', () => {
    const landing = makeAircraft({ barometricAltitudeFeet: 300, verticalRateFeetPerMinute: -800 })
    const track = only(updateTracks(EMPTY, [landing], START))
    expect(estimatePlace(track, START + 120 * SECOND).heightKm).toBe(0)
  })

  test('an aircraft crosses the 180 degree line', () => {
    const track = only(updateTracks(EMPTY, [makeAircraft({ longitude: 179.99 })], START))
    const place = estimatePlace(track, START + 60 * SECOND)
    expect(place.longitude).toBeGreaterThan(-180)
    expect(place.longitude).toBeLessThan(-179.7)
  })
})

describe('when an update arrives', () => {
  test('an aircraft that has turned moves smoothly to its new place', () => {
    const before = updateTracks(EMPTY, [makeAircraft()], START)
    const now = START + 60 * SECOND
    const turned = makeAircraft({ latitude: 51.52, longitude: 0.12, trackDegrees: 0 })
    const after = updateTracks(before, [turned], now)

    const expected = estimatePlace(only(before), now)
    const atFirst = estimatePlace(only(after), now)
    expect(distanceKm(expected, atFirst)).toBeLessThan(0.001)
    expect(atFirst.heightKm).toBeCloseTo(expected.heightKm)
    // Within a few seconds it is where the update puts it.
    const alone = only(updateTracks(EMPTY, [turned], now))
    expect(estimatePlace(only(after), now + 5 * SECOND)).toEqual(
      estimatePlace(alone, now + 5 * SECOND),
    )
  })

  test('an older position than the last one is ignored', () => {
    const tracks = updateTracks(EMPTY, [makeAircraft()], START)
    const older = makeAircraft({ longitude: 1, positionAgeSeconds: 50 })
    expect(updateTracks(tracks, [older], START + 30 * SECOND)).toEqual(tracks)
  })

  test('aircraft on the ground are left out, and one that lands goes', () => {
    const parked = makeAircraft({ onGround: true, barometricAltitudeFeet: null })
    expect(updateTracks(EMPTY, [parked], START).size).toBe(0)
    const flying = updateTracks(EMPTY, [makeAircraft()], START)
    expect(updateTracks(flying, [parked], START + 30 * SECOND).size).toBe(0)
  })

  test('an aircraft whose height was never given is left out, but one that omits it once stays', () => {
    const noHeight = makeAircraft({ barometricAltitudeFeet: null })
    expect(updateTracks(EMPTY, [noHeight], START).size).toBe(0)
    const flying = updateTracks(EMPTY, [makeAircraft()], START)
    const later = only(updateTracks(flying, [noHeight], START + 30 * SECOND))
    expect(later.heightKm).toBeCloseTo(35_000 * 0.0003048)
  })

  test('height by satellite is preferred to height by air pressure', () => {
    const track = only(
      updateTracks(EMPTY, [makeAircraft({ geometricAltitudeFeet: 36_000 })], START),
    )
    expect(track.heightKm).toBeCloseTo(36_000 * 0.0003048)
  })
})

test('an aircraft with no update for 150 seconds fades out, and is then forgotten', () => {
  const tracks = updateTracks(EMPTY, [makeAircraft()], START)
  const opacity = (seconds: number) => opacityAt(only(tracks), START + seconds * SECOND)
  expect([0, 150, 152.5, 155, 600].map(opacity)).toEqual([1, 1, 0.5, 0, 0])
  // Missing from an answer, it is kept until then.
  expect(updateTracks(tracks, [], START + 100 * SECOND).size).toBe(1)
  expect(updateTracks(tracks, [], START + 155 * SECOND).size).toBe(0)
})
