import { beforeEach, expect, test, vi } from 'vitest'
import { createSatelliteWork } from '../../workers/satellite-work.ts'
import type { TrailRequest } from './messages.ts'
import { ISS_CATALOGUE_NUMBER as ISS } from './satellite.ts'
import STATIONS from './stations.fixture.csv?raw'
import { createTrailTracker } from './trail-tracker.ts'

const TIME = Date.parse('2026-12-29T12:00:00Z')
const MINUTE = 60_000
const TIANGONG = 48_274

const work = createSatelliteWork()
work({ type: 'load', load: 1, downloads: [{ group: 'stations', csv: STATIONS, fetchedAt: TIME }] })
const ask = vi.fn<(request: TrailRequest) => void>()
let tracker = createTrailTracker(ask)

beforeEach(() => {
  ask.mockReset()
  tracker = createTrailTracker(ask)
})

function answer() {
  return ask.mock.calls.splice(0).map(([request]) => {
    const found = work({ ...request, load: 1 })
    return found?.type === 'trailed' && tracker.receive(found)
  })
}

test('asks once, and has nothing until the answer comes', () => {
  expect(tracker.find(ISS, TIME, 1)).toBeNull()
  expect(tracker.find(ISS, TIME + 16, 1)).toBeNull()
  expect(ask).toHaveBeenCalledTimes(1)
  answer()
  expect(tracker.find(ISS, TIME + 32, 1)).toMatchObject({ catalogueNumber: ISS })
  expect(ask).not.toHaveBeenCalled()
})

test.each([1, -60, 3600, 86_400])(
  'at speed %d, the trail always reaches an orbit each way',
  (speed) => {
    // How long an orbit takes is not known until the first answer, so give it time to get ahead.
    for (let frame = -3; frame < 0; frame += 1) {
      tracker.find(ISS, TIME + frame * 16 * speed, speed)
      answer()
    }
    let asked = 0
    // Two seconds of frames, with each answer a frame late.
    for (let frame = 0; frame <= 120; frame += 1) {
      const time = TIME + frame * 16 * speed
      const trail = tracker.find(ISS, time, speed)
      if (!trail) throw new Error(`Lost at frame ${frame}`)
      const spare = trail.periodMs / 90
      expect(trail.points[0]?.time).toBeLessThanOrEqual(time - trail.periodMs + spare)
      expect(trail.points.at(-1)?.time).toBeGreaterThanOrEqual(time + trail.periodMs - spare)
      asked += ask.mock.calls.length
      answer()
    }
    // At a day a second, each frame covers a quarter of an orbit.
    expect(asked).toBeLessThan(speed === 86_400 ? 70 : 6)
  },
)

test('keeps the last trail until the next one comes', () => {
  tracker.find(ISS, TIME, 1)
  answer()
  const later = TIME + 50 * MINUTE
  expect(tracker.find(ISS, later, 1)?.middle).toBe(TIME)
  answer()
  expect(tracker.find(ISS, later, 1)?.middle).toBeGreaterThan(TIME)
})

test('another satellite gets its own trail, and a late answer for the first is ignored', () => {
  tracker.find(ISS, TIME, 1)
  tracker.find(TIANGONG, TIME, 1)
  expect(ask).toHaveBeenCalledTimes(2)
  expect(answer()).toEqual([false, true])
  expect(tracker.find(TIANGONG, TIME, 1)?.catalogueNumber).toBe(TIANGONG)
})

test('a satellite with no trail is not asked for in every frame', () => {
  const far = TIME + 30 * 86_400_000
  tracker.find(ISS, far, 1)
  answer()
  expect(tracker.find(ISS, far + 1000, 1)?.points).toEqual([])
  expect(ask).not.toHaveBeenCalled()
  tracker.find(ISS, TIME, 1)
  expect(ask).toHaveBeenCalledTimes(1)
})
