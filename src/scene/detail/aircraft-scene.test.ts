import { afterEach, describe, expect, test } from 'vitest'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { toScene } from '../scene-space.ts'
import { attitudeOf, findAircraftLook, findDetailAircraft } from './aircraft-scene.ts'

afterEach(() => useAircraftStore.setState(useAircraftStore.getInitialState()))

const pitch = (climb: number) =>
  attitudeOf(makeAircraft({ groundSpeedKnots: 200, verticalRateFeetPerMinute: climb })).pitch

describe('which way it points', () => {
  test('is where its nose is, or else where it is going', () => {
    expect(attitudeOf(makeAircraft({ headingDegrees: 80, trackDegrees: 90 })).heading).toBe(80)
    expect(attitudeOf(makeAircraft({ headingDegrees: null, trackDegrees: 90 })).heading).toBe(90)
  })

  test('is up when it climbs and down when it lands, but never steep', () => {
    expect(pitch(2500)).toBeGreaterThan(pitch(0))
    expect(pitch(-2500)).toBeLessThan(0)
    expect(pitch(90_000)).toBe(15)
  })

  test('is level for a helicopter, and for nothing at all it is a guess', () => {
    expect(attitudeOf(makeAircraft({ category: 'A7' })).pitch).toBe(0)
    expect(attitudeOf(null)).toEqual({ heading: 270, pitch: 2.5 })
  })
})

test('it stays after the feed loses it', () => {
  const aircraft = makeAircraft()
  useAircraftStore.setState({ tracks: updateTracks(new Map(), [aircraft], Date.now()) })
  expect(findDetailAircraft(aircraft.id)).toEqual(aircraft)
  useAircraftStore.setState({ tracks: new Map() })
  expect(findDetailAircraft(aircraft.id)).toEqual(aircraft)
  expect(findDetailAircraft('other')).toBeNull()
})

test.each([90, 270])('it is seen from in front, and from its sunny side: Sun at %i', (azimuth) => {
  const flying = makeAircraft({ trackDegrees: 0, headingDegrees: 0 })
  const { look } = findAircraftLook(flying, { azimuth, elevation: 20 }, true)
  const across = Math.sin((look.azimuth * Math.PI) / 180)
  const forwards = Math.cos((look.azimuth * Math.PI) / 180)
  // The nose points to -Z.
  expect(forwards).toBeLessThan(0)
  expect(Math.sign(across)).toBe(Math.sign(toScene({ azimuth, elevation: 0 }).x))
  expect(look.elevation).toBeGreaterThan(5)
})
