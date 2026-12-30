import { PerspectiveCamera } from 'three'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { distanceKm, travel } from '../../astro/great-circle.ts'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { ISS, showStations } from '../../store/satellites.fixture.ts'
import { findSatellite } from '../../store/satellite-store.ts'
import { nearest } from '../pick.ts'
import { vectorToScreen } from '../scene-space.ts'
import {
  aircraftCentre,
  findCoverageEdge,
  findGlobeAircraft,
  GLOBE_RANGE_KM,
  locateOnGlobe,
  visitGlobeSatellites,
  type GlobeSatellite,
} from './globe-objects.ts'
import { findGlobeBodies } from './globe-bodies.ts'
import { findNearOnGlobe, type GlobePickView } from './globe-pick.ts'
import { lookFor, placeToGlobe, pointGlobeCamera } from './globe-space.ts'

const NOW = Date.parse('2026-12-29T12:00:00Z')
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
const CENTRE = aircraftCentre(GREENWICH)
const PLANE = { kind: 'aircraft', id: 'abc123', name: 'BAW123' } as const

/** One aircraft this far from the middle of the Grid Square. */
const tracksAt = (km: number, changes = {}) =>
  updateTracks(new Map(), [makeAircraft({ ...travel(CENTRE, 60, km), ...changes })], NOW)

let stop = () => {}
beforeEach(async () => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  useObserverStore.getState().choosePlace(GREENWICH)
  stop = await showStations(NOW)
})
afterEach(() => {
  stop()
  useClockStore.getState().returnToLive()
  useObserverStore.getState().forgetPlace()
  useAircraftStore.setState(useAircraftStore.getInitialState())
  vi.useRealTimers()
})

describe('aircraft', () => {
  test('show up to 100 nautical miles from the middle of the Grid Square', () => {
    expect(GLOBE_RANGE_KM).toBeCloseTo(185.2)
    expect(findGlobeAircraft(tracksAt(184), GREENWICH, NOW)).toHaveLength(1)
    expect(findGlobeAircraft(tracksAt(187), GREENWICH, NOW)).toEqual([])
  })

  test('are at the right place and height, and point the way they fly', () => {
    const [one] = findGlobeAircraft(tracksAt(150, { trackDegrees: 0 }), GREENWICH, NOW)
    if (!one) throw new Error('No aircraft')
    const place = travel(CENTRE, 60, 150)
    expect(one.at.distanceTo(placeToGlobe({ ...place, heightKm: 10.668 }))).toBeLessThan(1e-6)
    const [from, to] = [lookFor(one.at), lookFor(one.front)]
    expect(to.latitude).toBeGreaterThan(from.latitude)
    expect(to.longitude).toBeCloseTo(from.longitude, 6)
  })

  test('are nowhere while the clock is Scrubbed', () => {
    useAircraftStore.setState({ tracks: tracksAt(150) })
    expect(locateOnGlobe(PLANE, GREENWICH, new Date(NOW))).not.toBeNull()
    useClockStore.getState().pause()
    expect(locateOnGlobe(PLANE, GREENWICH, new Date(NOW))).toBeNull()
  })

  test('the edge is a closed ring, 100 nautical miles from the middle all round', () => {
    const edge = findCoverageEdge(GREENWICH)
    expect(edge[0]?.distanceTo(edge.at(-1) ?? placeToGlobe(GREENWICH))).toBeLessThan(1e-9)
    // `lookFor` gives the angle at the middle of the Earth, so compare lengths instead.
    const middle = placeToGlobe({ ...CENTRE, heightKm: 0 })
    for (const point of edge) {
      expect(middle.distanceTo(point) * 6378.137).toBeGreaterThan(GLOBE_RANGE_KM * 0.99)
      expect(middle.distanceTo(point) * 6378.137).toBeLessThan(GLOBE_RANGE_KM * 1.01)
    }
    expect(distanceKm(CENTRE, GREENWICH)).toBeLessThan(18)
  })
})

/** Asks twice, because the worker answers after the first time. */
function satellitesNow() {
  const found: GlobeSatellite[] = []
  visitGlobeSatellites(GREENWICH, new Date(NOW), () => {})
  visitGlobeSatellites(GREENWICH, new Date(NOW), (satellite, at) =>
    found.push({ satellite, at: at.clone() }),
  )
  return found
}

describe('satellites', () => {
  test('show at their true height, wherever they are, with the ISS on top', () => {
    const found = satellitesNow()
    expect(found.length).toBeGreaterThan(1)
    expect(found.at(-1)?.satellite.name).toBe('ISS')
    for (const { satellite, at } of found) {
      const { latitude, longitude } = lookFor(at)
      // The angle at the middle of the Earth is not quite the latitude, which matters little here.
      const ground = placeToGlobe({ latitude, longitude, heightKm: 0 })
      const heightKm =
        findSatellite(satellite.catalogueNumber, GREENWICH, new Date(NOW))?.heightKm ?? NaN
      expect((at.length() - ground.length()) * 6378.137).toBeCloseTo(heightKm, -0.5)
    }
  })
})

const view = (changes: Partial<GlobePickView>): GlobePickView => ({
  look: { ...lookFor(placeToGlobe({ ...travel(CENTRE, 60, 150), heightKm: 0 })), altitude: 0.1 },
  size: { width: 800, height: 600 },
  layers: useLayerStore.getInitialState(),
  aircraft: findGlobeAircraft(tracksAt(150), GREENWICH, NOW),
  satellites: [],
  ...changes,
})

const tap = (changes: Partial<GlobePickView> = {}, at = { x: 402, y: 303 }) =>
  nearest(findNearOnGlobe(at, view(changes)))

describe('tapping', () => {
  test('picks out an aircraft, but not from too far away or when they are off', () => {
    expect(tap()).toEqual(PLANE)
    expect(tap({}, { x: 480, y: 300 })).toBeNull()
    expect(tap({ layers: { ...useLayerStore.getInitialState(), aircraft: false } })).toBeNull()
  })

  test('picks out a satellite, but never through the Earth', () => {
    const satellites = satellitesNow().filter(({ satellite }) => satellite.name === 'ISS')
    const above = satellites[0] && lookFor(satellites[0].at)
    if (!above) throw new Error('No ISS')
    expect(tap({ satellites, aircraft: [], look: { ...above, altitude: 2 } })).toEqual(ISS)
    const beneath = { latitude: -above.latitude, longitude: above.longitude + 180, altitude: 2 }
    expect(tap({ satellites, aircraft: [], look: beneath })).toBeNull()
    const layers = { ...useLayerStore.getInitialState(), spaceStations: false }
    expect(tap({ satellites, aircraft: [], look: { ...above, altitude: 2 }, layers })).toBeNull()
  })

  test('from far away picks out the Earth, and the planets around it', () => {
    const look = { latitude: 20, longitude: 40, altitude: 60 }
    const bodies = findGlobeBodies(new Date(NOW))
    const satellites = satellitesNow()
    expect(tap({ look, satellites, bodies }, { x: 400, y: 300 })).toEqual({ kind: 'earth' })
    const camera = new PerspectiveCamera()
    pointGlobeCamera(camera, look, { width: 800, height: 600 })
    const moon = bodies.find(({ name }) => name === 'Moon')
    const point = moon && vectorToScreen(moon.at, camera, { width: 800, height: 600 })
    if (!point) throw new Error('No Moon')
    expect(tap({ look, bodies }, point)).toEqual({ kind: 'body', name: 'Moon' })
  })
})
