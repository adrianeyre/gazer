import { expect, test } from 'vitest'
import { ISS_CATALOGUE_NUMBER, listSatellites } from '../data/satellites/satellite.ts'
import { sightAll } from '../data/satellites/sightings.fixture.ts'
import STATIONS from '../data/satellites/stations.fixture.csv?raw'
import { toDegrees } from './angles.ts'
import { findSpin } from './orbits.ts'
import type { Vector } from './sky-position.ts'
import { findStationAxes } from './station.ts'

const NOW = Date.parse('2026-12-29T18:00:00Z')
const iss = listSatellites([{ csv: STATIONS, fetchedAt: NOW, group: 'stations' }]).filter(
  ({ catalogueNumber }) => catalogueNumber === ISS_CATALOGUE_NUMBER,
)

function axesFrom(latitude: number, longitude: number, time: Date) {
  const place = { latitude, longitude, heightKm: 0 }
  const [sighting] = sightAll(iss, place, time)
  if (!sighting) throw new Error('No ISS')
  return findStationAxes(sighting, place, time)
}

const dot = (a: Vector, b: Vector) => a.x * b.x + a.y * b.y + a.z * b.z

test.each([0, 23, 46, 69])('the ISS flies level along its orbit, %d minutes on', (minutes) => {
  const time = new Date(NOW + minutes * 60_000)
  const { up, forward } = axesFrom(51.4779, 0, time)
  expect(dot(up, up)).toBeCloseTo(1)
  expect(dot(forward, forward)).toBeCloseTo(1)
  expect(dot(up, forward)).toBeCloseTo(0)
  // Its orbit is tilted by 51.6 degrees from the equator, and it goes round as the Earth turns.
  const { north } = findSpin('Earth', time)
  const pole = {
    x: up.y * forward.z - up.z * forward.y,
    y: up.z * forward.x - up.x * forward.z,
    z: up.x * forward.y - up.y * forward.x,
  }
  expect(Math.abs(toDegrees(Math.acos(dot(pole, north))) - 51.6)).toBeLessThan(0.2)
})

test('it does not matter who is looking', () => {
  const time = new Date(NOW)
  const [here, there] = [axesFrom(51.4779, 0, time), axesFrom(-33.9, 151.2, time)]
  expect(dot(here.up, there.up)).toBeCloseTo(1, 4)
  expect(dot(here.forward, there.forward)).toBeCloseTo(1, 4)
})
