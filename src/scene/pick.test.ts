import { Matrix4 } from 'three'
import { beforeEach, describe, expect, test } from 'vitest'
import { LOW_ORBIT } from '../data/satellites/sightings.fixture.ts'
import { angleBetween, type Equatorial, type SkyDirection } from '../astro/sky-position.ts'
import { updateTracks } from '../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../data/aircraft/aircraft.fixture.ts'
import { NAMED_STARS } from '../data/catalogs/stars.ts'
import { useLayerStore } from '../store/layer-store.ts'
import { findNear, nearest, type PickView, type Point } from './pick.ts'
import { PIECES } from './constellation-lines.ts'
import { starToSky } from './locate.ts'
import { starsToScene } from './scene-space.ts'
import { findAircraft } from './sky-aircraft.ts'
import { findBodies } from './sky-bodies.ts'
import type { SkySatellite } from './sky-satellites.ts'

const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const NIGHT = new Date('2026-12-30T02:00:00Z')
const SIZE = { width: 390, height: 844 }
const MIDDLE = { x: SIZE.width / 2, y: SIZE.height / 2 }

function look(direction: SkyDirection, changes: Partial<PickView> = {}): PickView {
  const bodies = findBodies(GREENWICH, NIGHT)
  return {
    look: { direction, roll: 0, fieldOfView: 60 },
    size: SIZE,
    layers: useLayerStore.getInitialState(),
    sun: bodies.Sun.position,
    starTurn: starsToScene(GREENWICH, NIGHT),
    bodies,
    aircraft: [],
    satellites: [],
    ...changes,
  }
}

const pick = (view: PickView, tap: Point = MIDDLE, reach?: number) =>
  nearest(findNear(tap, view, reach))
const beside = (right: number) => ({ x: MIDDLE.x + right, y: MIDDLE.y })

const plane = () => {
  const tracks = updateTracks(new Map(), [makeAircraft({ latitude: 51.7 })], NIGHT.getTime())
  const [found] = findAircraft(tracks, GREENWICH, NIGHT.getTime())
  if (!found) throw new Error('No plane')
  return found
}

const satelliteAt = (position: SkyDirection): SkySatellite => ({
  satellite: {
    name: 'ISS',
    catalogueNumber: 25544,
    kind: 'spaceStations',
    isBright: true,
    fetchedAt: NIGHT.getTime(),
    path: LOW_ORBIT,
  },
  position: { ...position, distanceKm: 500 },
  visibility: { isVisible: true },
})

const apartInSky = (a: Equatorial, b: Equatorial) =>
  angleBetween(starToSky(a, GREENWICH, NIGHT), starToSky(b, GREENWICH, NIGHT))

const sirius = NAMED_STARS[0]
if (!sirius) throw new Error('No Sirius')
const siriusAt = starToSky(sirius, GREENWICH, NIGHT)
const siriusObject = { kind: 'star', star: 0 }

beforeEach(() => useLayerStore.setState(useLayerStore.getInitialState()))

describe('a tap picks out', () => {
  test('an aircraft', () => {
    const one = plane()
    expect(pick(look(one.position, { aircraft: [one] }))).toEqual({
      kind: 'aircraft',
      id: 'abc123',
      name: 'BAW123',
    })
  })

  test('a satellite', () => {
    expect(pick(look(siriusAt, { satellites: [satelliteAt(siriusAt)] }))).toEqual({
      kind: 'satellite',
      catalogueNumber: 25544,
    })
  })

  test.each(['Moon', 'Jupiter'] as const)('%s', (name) => {
    const { position } = findBodies(GREENWICH, NIGHT)[name]
    expect(position.elevation).toBeGreaterThan(0)
    expect(pick(look(position))).toEqual({ kind: 'body', name })
  })

  test('the Sun', () => {
    const noon = new Date('2026-12-29T12:00:00Z')
    const bodies = findBodies(GREENWICH, noon)
    const starTurn = starsToScene(GREENWICH, noon)
    const view = look(bodies.Sun.position, { bodies, sun: bodies.Sun.position, starTurn })
    expect(pick(view)).toEqual({ kind: 'body', name: 'Sun' })
  })

  test('a star', () => expect(pick(look(siriusAt))).toEqual(siriusObject))

  test('a constellation, from the middle of one of its lines', () => {
    const line = PIECES.find(
      ({ constellation, from, to }) =>
        constellation.id === 'Ori' &&
        apartInSky(from, to) > 6 &&
        starToSky(from, GREENWICH, NIGHT).elevation > 10 &&
        starToSky(to, GREENWICH, NIGHT).elevation > 10,
    )
    if (!line) throw new Error('No line')
    const [from, to] = [line.from, line.to].map((star) => starToSky(star, GREENWICH, NIGHT))
    if (!from || !to) throw new Error('No line')
    const middle = {
      azimuth: (from.azimuth + to.azimuth) / 2,
      elevation: (from.elevation + to.elevation) / 2,
    }
    const layers = { ...useLayerStore.getInitialState(), stars: false }
    expect(pick(look(middle, { layers }))).toEqual({ kind: 'constellation', id: 'Ori' })
  })
})

const down = (pixels: number) => ({ x: MIDDLE.x, y: MIDDLE.y + pixels })

describe('small objects', () => {
  test('can be tapped a little to one side', () => {
    const view = look(siriusAt, { satellites: [satelliteAt(siriusAt)] })
    expect(findNear(beside(25), view).map(({ object }) => object.kind)).toContain('satellite')
    expect(findNear(beside(27), view).map(({ object }) => object.kind)).not.toContain('satellite')
  })

  test('the nearest is chosen where several are in reach', () => {
    const other = { ...siriusAt, elevation: siriusAt.elevation - 3 }
    const view = look(siriusAt, { satellites: [satelliteAt(other)] })
    expect(pick(view, down(5))).toEqual(siriusObject)
    expect(pick(view, down(38))).toMatchObject({ kind: 'satellite' })
  })

  test('a star behind a plane is not mistaken for it', () => {
    const one = { ...plane(), position: { ...plane().position, ...siriusAt } }
    expect(pick(look(siriusAt, { aircraft: [one] }), beside(12))).toMatchObject({
      kind: 'aircraft',
    })
  })
})

test('nothing below the horizon, out of reach or switched off is picked out', () => {
  const off = { ...useLayerStore.getInitialState(), stars: false, constellations: false }
  expect(pick(look(siriusAt, { layers: off }))).toBeNull()
  expect(
    pick(
      look(siriusAt, {
        layers: { ...off, satellites: false },
        satellites: [satelliteAt(siriusAt)],
      }),
    ),
  ).toBeNull()
  // Its group alone can be off too.
  const layers = { ...off, spaceStations: false }
  expect(pick(look(siriusAt, { layers, satellites: [satelliteAt(siriusAt)] }))).toBeNull()
  expect(pick(look({ azimuth: 180, elevation: -40 }))).toBeNull()
  // The stars turn with the sky, so without turning them Sirius is elsewhere.
  expect(pick(look(siriusAt, { starTurn: new Matrix4() }))).not.toEqual(siriusObject)
})
