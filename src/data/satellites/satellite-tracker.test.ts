import { beforeEach, expect, test, vi } from 'vitest'
import type { Place } from '../../astro/place.ts'
import { angleBetween } from '../../astro/sky-position.ts'
import { createSatelliteWork } from '../../workers/satellite-work.ts'
import type { SightAnswer, SightRequest } from './messages.ts'
import { createFleet } from './fleet.ts'
import { ISS_CATALOGUE_NUMBER, listSatellites, sightSatellites, toSlices } from './satellite.ts'
import { sightAll } from './sightings.fixture.ts'
import STATIONS from './stations.fixture.csv?raw'

const GREENWICH = { latitude: 51.4779, longitude: -0.0015, heightKm: 0.046 }
const PARIS = { latitude: 48.857, longitude: 2.352, heightKm: 0 }
/** Near the top of a pass, where the ISS crosses the sky fastest. */
const TIME = Date.parse('2026-12-29T01:39:01.300Z')
const SECOND = 1000
const HOUR = 3600 * SECOND

const download = { group: 'stations', csv: STATIONS, fetchedAt: TIME } as const
const satellites = listSatellites([download])
const listed = toSlices(satellites).flat()
const work = createSatelliteWork()
const loaded = work({ type: 'load', load: 1, downloads: [download] })
if (loaded?.type !== 'loaded') throw new Error('Nothing was loaded')
const { slices } = loaded

const ask = vi.fn<(request: SightRequest) => void>()
let fleet = createFleet(slices, ask)
beforeEach(() => {
  ask.mockReset()
  fleet = createFleet(slices, ask)
})

/** The answers to everything asked since the last time. */
function answerAll(): SightAnswer[] {
  const answers = ask.mock.calls.map(([request]) => work({ ...request, load: 1 }))
  ask.mockClear()
  return answers.filter((answer) => answer?.type === 'sighted')
}
const receiveAll = () => answerAll().map((answer) => fleet.receive(answer))

const truth = (time: number) =>
  sightAll(satellites, GREENWICH, new Date(time)).find(
    ({ catalogueNumber }) => catalogueNumber === ISS_CATALOGUE_NUMBER,
  )
const findIss = (time: number, speed = 1) =>
  fleet.find(ISS_CATALOGUE_NUMBER, GREENWICH, time, speed) ?? undefined

/** The names of all that can be found, in the order they are drawn. */
function findAll(place: Place, time: number, speed = 1): string[] {
  const names: string[] = []
  fleet.visit(place, time, speed, ({ name }) => names.push(name))
  return names
}

test('there is nothing to show until the worker answers', () => {
  expect(findAll(GREENWICH, TIME)).toEqual([])
  expect(receiveAll()).toEqual([true, true, true])
  expect(findAll(GREENWICH, TIME)).toHaveLength(3)
})

test.each([1, -1, 60, 600, 3600])(
  'at %d times normal speed, movement is smooth and true',
  (speed) => {
    findIss(TIME, speed)
    receiveAll()
    let asked = 0
    let last = findIss(TIME, speed)
    // 5 seconds of frames.
    for (let frame = 1; frame <= 300; frame += 1) {
      const time = TIME + (frame / 60) * SECOND * speed
      const found = findIss(time, speed)
      const expected = truth(time)
      if (!found || !expected || !last) throw new Error(`Lost at frame ${frame}`)
      expect(angleBetween(found.position, expected.position)).toBeLessThan(0.05)
      expect(Math.abs(found.position.distanceKm - expected.position.distanceKm)).toBeLessThan(1)
      expect(found.position).not.toEqual(last.position)
      last = found
      asked += ask.mock.calls.length
      receiveAll()
    }
    // Far less often than the 300 frames.
    expect(asked).toBeLessThan(speed === 3600 ? 70 : 11)
  },
)

test('a paused clock asks once, and then for nothing more', () => {
  findIss(TIME, 0)
  expect(receiveAll()).toEqual([true, true])
  expect(findIss(TIME, 0)).toBeDefined()
  expect(ask).not.toHaveBeenCalled()
})

test('changing speed does not make them blink', () => {
  findIss(TIME, 60)
  receiveAll()
  expect(findIss(TIME, 60)).toBeDefined()
  // The worker has not answered for the new speed yet.
  expect(findIss(TIME + 16, 0)).toBeDefined()
  receiveAll()
  expect(findIss(TIME + 16, 0)).toBeDefined()
})

test('a late answer for another place is ignored', () => {
  findAll(PARIS, TIME)
  const late = answerAll()
  findAll(GREENWICH, TIME)
  expect(late.map((answer) => fleet.receive(answer))).toEqual([false, false, false])
  expect(findAll(GREENWICH, TIME)).toEqual([])
  receiveAll()
  expect(findIss(TIME)?.position.azimuth).toBeCloseTo(truth(TIME)?.position.azimuth ?? NaN, 1)
})

test('a late answer for another time is ignored', () => {
  findAll(GREENWICH, TIME)
  const late = answerAll()
  findAll(GREENWICH, TIME + HOUR)
  expect(late.map((answer) => fleet.receive(answer))).toEqual([false, false, false])
  expect(findAll(GREENWICH, TIME + HOUR)).toEqual([])
})

test('a clock too fast to follow asks for nothing, and leaves the worker to its other work', () => {
  expect(findAll(GREENWICH, TIME, 86_400)).toEqual([])
  expect(ask).not.toHaveBeenCalled()
})

test('each slice is asked about by itself, the first one first, and shows as soon as it is in', () => {
  const [first = []] = slices
  fleet = createFleet([first.slice(2), first.slice(0, 2)], ask)
  findAll(GREENWICH, TIME)
  expect(ask.mock.calls.map(([{ slice }]) => slice)).toEqual([0, 0, 0, 1, 1, 1])
  const rows = sightSatellites(listed.slice(2), GREENWICH, new Date(TIME))
  for (const [request] of ask.mock.calls.slice(0, 2)) {
    fleet.receive({ ...request, type: 'sighted', sightings: rows.slice() })
  }
  expect(findAll(GREENWICH, TIME)).toEqual(['ISS'])
  // The first slice is drawn last, so that it is on top.
  for (const [request] of ask.mock.calls.slice(3, 5)) {
    fleet.receive({ ...request, type: 'sighted', sightings: new Float32Array(rows.length * 2) })
  }
  expect(findAll(GREENWICH, TIME)).toEqual(['SARAMAGO', 'Tiangong', 'ISS'])
})

test('a worker that falls behind is not swamped', () => {
  for (let jump = 0; jump < 20; jump += 1) findAll(GREENWICH, TIME + jump * HOUR)
  expect(ask.mock.calls.length).toBeLessThanOrEqual(4)
  // Once it catches up, the present time is asked for.
  receiveAll()
  findAll(GREENWICH, TIME + 19 * HOUR)
  receiveAll()
  expect(findAll(GREENWICH, TIME + 19 * HOUR)).toHaveLength(3)
})
