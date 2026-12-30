import { expect, test } from 'vitest'
import { travel } from '../astro/great-circle.ts'
import { shortestTurn } from '../astro/angles.ts'
import { updateTracks } from '../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../data/aircraft/aircraft.fixture.ts'
import type { Aircraft } from '../data/aircraft/aircraft.ts'
import { useSettingsStore } from '../store/settings-store.ts'
import { outlinePath, OUTLINES } from './aircraft-outlines.ts'
import {
  findAircraft,
  findLabelled,
  findOutline,
  MOST_LABELS,
  nameAircraft,
  outlinePixels,
} from './sky-aircraft.ts'

const START = new Date('2026-12-29T12:00:00.000Z').getTime()
const OBSERVER = { latitude: 51.4779, longitude: 0, heightKm: 0 }

/** An aircraft this far from the Observer over the ground, in this direction. */
function away(azimuth: number, km: number, changes: Partial<Aircraft> = {}): Aircraft {
  return makeAircraft({ id: `${azimuth}/${km}`, ...travel(OBSERVER, azimuth, km), ...changes })
}

const find = (aircraft: Aircraft[], time = START) =>
  findAircraft(updateTracks(new Map(), aircraft, START), OBSERVER, time)

function findOne(aircraft: Aircraft) {
  const [found] = find([aircraft])
  if (!found) throw new Error('It is not in the sky')
  return found
}

test('aircraft are at the right azimuth, elevation and distance', () => {
  // As high as it is far, so 45 degrees up, less a little for the curve of the Earth.
  const feet = 10 / 0.0003048
  const { position } = findOne(away(120, 10, { barometricAltitudeFeet: feet }))
  expect(position.azimuth).toBeCloseTo(120, 0)
  expect(position.elevation).toBeCloseTo(45, 0)
  expect(position.distanceKm).toBeCloseTo(Math.hypot(10, 10), 1)
})

test('they point the way they are flying across the sky', () => {
  // To the north, one flying east goes right, and one flying south comes overhead.
  const east = findOne(away(0, 20, { trackDegrees: 90 }))
  expect(shortestTurn((east.ahead?.azimuth ?? NaN) - east.position.azimuth)).toBeGreaterThan(0.1)
  expect(east.ahead?.elevation).toBeCloseTo(east.position.elevation, 1)
  const south = findOne(away(0, 20, { trackDegrees: 180 }))
  expect(south.ahead?.elevation).toBeGreaterThan(south.position.elevation + 0.05)
  expect(shortestTurn((south.ahead?.azimuth ?? NaN) - south.position.azimuth)).toBeCloseTo(0, 2)
})

test('only those within 100 km of the exact place are kept, nearest first', () => {
  const found = find([away(10, 99), away(20, 101), away(30, 5), away(200, 60)])
  expect(found.map(({ aircraft }) => aircraft.id)).toEqual(['30/5', '200/60', '10/99'])
})

test('those below the horizon are left out', () => {
  expect(find([away(0, 90, { barometricAltitudeFeet: 500 })])).toEqual([])
})

test('they fade out when no longer heard from', () => {
  const still = away(0, 10, { groundSpeedKnots: 0 })
  expect(find([still], START + 100_000)).toMatchObject([{ opacity: 1 }])
  expect(find([still], START + 152_500)).toMatchObject([{ opacity: 0.5 }])
  expect(find([still], START + 155_000)).toEqual([])
})

test('one that does not say which way it is flying is a dot, not a guess', () => {
  expect(findOutline(findOne(away(0, 10)))).toBe('narrowbody')
  const unknown = findOne(away(0, 10, { trackDegrees: null, headingDegrees: null }))
  expect(unknown.ahead).toBeNull()
  expect(findOutline(unknown)).toBe('unknown-direction')
})

test('every outline is large enough to see on a phone, even far away', () => {
  // A phone 844 pixels high, at the widest view.
  const degreesPerPixel = 90 / 844
  for (const outline of OUTLINES) {
    const [near, far] = [5, 100].map((km) => outlinePixels(outline, km, degreesPerPixel))
    expect(far).toBeGreaterThan(16)
    expect(near).toBeGreaterThan(far ?? NaN)
  }
  // Zoomed in on one passing low, its real size is larger.
  expect(outlinePixels('narrowbody', 1.5, 10 / 844)).toBeGreaterThan(100)
  expect(outlinePixels('widebody', 0.1, 10 / 844)).toBe(160)
})

test('every outline has a shape of its own, clear of the edge', () => {
  const paths = OUTLINES.map(outlinePath)
  expect(new Set(paths).size).toBe(OUTLINES.length)
  for (const number of paths.join(' ').match(/-?\d+(\.\d+)?/g) ?? []) {
    expect(Math.abs(Number(number))).toBeLessThanOrEqual(28)
  }
})

test('labels are for nearby aircraft and the selected one, which comes first', () => {
  const found = find([away(0, 10), away(90, 20), away(180, 60), away(270, 80)])
  const ids = (selected: string | null) =>
    findLabelled(found, selected).map(({ aircraft }) => aircraft.id)
  expect(ids(null)).toEqual(['0/10', '90/20'])
  expect(ids('270/80')).toEqual(['270/80', '0/10', '90/20'])
  expect(ids('90/20')).toEqual(['90/20', '0/10'])
  const crowd = find(Array.from({ length: 50 }, (_, index) => away(index * 7, 15)))
  expect(findLabelled(crowd, null)).toHaveLength(12)
})

test('the settings choose how many labels there are', () => {
  const crowd = find(
    Array.from({ length: 60 }, (_, index) => away(index * 6, index < 30 ? 10 : 50)),
  )
  useSettingsStore.getState().change({ labelDensity: 'few' })
  expect(findLabelled(crowd, null)).toHaveLength(4)
  useSettingsStore.getState().change({ labelDensity: 'many' })
  expect(findLabelled(crowd, null)).toHaveLength(MOST_LABELS)
  expect(findLabelled(find([away(0, 50)]), null)).toHaveLength(1)
  useSettingsStore.getState().reset()
  expect(findLabelled(find([away(0, 50)]), null)).toHaveLength(0)
})

test('an aircraft is called by the best name it gives', () => {
  expect(nameAircraft(makeAircraft())).toBe('BAW123')
  expect(nameAircraft(makeAircraft({ callsign: null }))).toBe('G-TEST')
  expect(nameAircraft(makeAircraft({ callsign: null, registration: null }))).toBe('A320')
  const unknown = makeAircraft({ callsign: null, registration: null, typeCode: null })
  expect(nameAircraft(unknown)).toBe('Plane')
})
