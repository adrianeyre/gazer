import type { Vector3 } from 'three'
import { expect, test } from 'vitest'
import { ISS_CATALOGUE_NUMBER, listSatellites } from '../../data/satellites/satellite.ts'
import { sightAll } from '../../data/satellites/sightings.fixture.ts'
import STATIONS from '../../data/satellites/stations.fixture.csv?raw'
import { traceTrail } from '../../data/satellites/trail.ts'
import { skyToEarthFixed } from '../../astro/sky-position.ts'
import { lookFor, placeToGlobe, toGlobe } from './globe-space.ts'
import { findTrailLines } from './trail-lines.ts'

const MIDDLE = Date.parse('2026-12-29T12:00:00Z')
const TIME = MIDDLE + 600_000
const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const iss = listSatellites([{ group: 'stations', csv: STATIONS, fetchedAt: MIDDLE }]).filter(
  ({ catalogueNumber }) => catalogueNumber === ISS_CATALOGUE_NUMBER,
)
const trail = traceTrail(iss[0], ISS_CATALOGUE_NUMBER, MIDDLE)
const { orbit, before, after } = findTrailLines(trail, TIME)

const longestPiece = (line: readonly Vector3[]) =>
  Math.max(...line.slice(1).map((point, index) => point.distanceTo(line[index] ?? point)))

test('the orbit goes through the satellite, and the ground track is straight below it', () => {
  const [sighting] = sightAll(iss, GREENWICH, new Date(TIME))
  if (!sighting) throw new Error('No ISS')
  const at = toGlobe(skyToEarthFixed(sighting.position, GREENWICH))
  const nearest = Math.min(...orbit.map((point) => point.distanceTo(at)))
  // Points are up to 2 degrees apart.
  expect(nearest).toBeLessThan(0.02)
  expect(before.at(-1)?.distanceTo(after[0] ?? at)).toBeLessThan(1e-9)
  expect(after[0]?.angleTo(at)).toBeLessThan(0.004)
})

test('the orbit is a ring that closes, and the track is not', () => {
  const middle = orbit[Math.round(orbit.length / 2)]
  expect(orbit[0]?.distanceTo(middle ?? orbit[0])).toBeLessThan(0.06)
  expect(before[0]?.distanceTo(after[0] ?? before[0])).toBeGreaterThan(0.1)
})

test('nothing jumps across the map at the 180 degree line', () => {
  const track = [...before, ...after].map((point) => lookFor(point).longitude)
  const crossings = track.filter(
    (longitude, index) => Math.abs(longitude - (track[index - 1] ?? longitude)) > 180,
  )
  expect(crossings.length).toBeGreaterThanOrEqual(1)
  for (const line of [orbit, before, after]) expect(longestPiece(line)).toBeLessThan(0.05)
})

test('it stays just above the ground, even halfway between two points', () => {
  for (const line of [before, after]) {
    line.slice(1).forEach((point, index) => {
      const halfway = point.clone().lerp(line[index] ?? point, 0.5)
      const surface = placeToGlobe({ ...lookFor(halfway), heightKm: 0 }).length()
      expect(halfway.length()).toBeGreaterThan(surface)
    })
  }
})

test('there are no lines without a trail, or far from it', () => {
  const nothing = { orbit: [], before: [], after: [] }
  expect(findTrailLines({ ...trail, points: [] }, TIME)).toEqual(nothing)
  expect(findTrailLines(trail, TIME + 86_400_000)).toEqual(nothing)
})
