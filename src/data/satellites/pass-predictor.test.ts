import { beforeEach, expect, test, vi } from 'vitest'
import type { PassRequest } from './messages.ts'
import { createPassPredictor } from './pass-predictor.ts'
import type { VisiblePass } from './visible-passes.ts'

const NOW = Date.parse('2026-12-29T12:20:00Z')
const HOUR = 3_600_000
const DAY = 24 * HOUR
const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const PARIS = { latitude: 48.857, longitude: 2.352, heightKm: 0 }

const ask = vi.fn<(request: PassRequest) => void>()
let predictor = createPassPredictor(ask)
beforeEach(() => {
  ask.mockReset()
  predictor = createPassPredictor(ask)
})

const moment = (time: number) => ({ time, azimuth: 0, elevation: 20 })

function makePass(catalogueNumber: number, time: number): VisiblePass {
  const [start, peak, end] = [moment(time), moment(time + 60_000), moment(time + 120_000)]
  return { catalogueNumber, start, peak, end, endsInShadow: false }
}

const asked = () => ask.mock.calls.map(([{ catalogueNumber }]) => catalogueNumber)

/** Answers the last request, with passes that start at these times. */
function answer(...times: number[]): boolean {
  const request = ask.mock.lastCall?.[0]
  if (!request) throw new Error('Nothing was asked')
  const { round, catalogueNumber, from } = request
  const passes = times.map((time) => makePass(catalogueNumber, time))
  const prediction = { catalogueNumber, from, until: from + 7 * DAY, passes }
  return predictor.receive({ type: 'predicted', round, prediction }, NOW)
}

test('asks once for one satellite, and drops passes as they end', () => {
  expect(predictor.find(1, GREENWICH, NOW)).toBeNull()
  expect(predictor.find(1, GREENWICH, NOW)).toBeNull()
  expect(asked()).toEqual([1])
  expect(answer(NOW + HOUR, NOW + 5 * HOUR)).toBe(true)
  expect(predictor.find(1, GREENWICH, NOW)?.passes).toHaveLength(2)
  expect(predictor.find(1, GREENWICH, NOW + HOUR + 60_000)?.passes).toHaveLength(2)
  expect(predictor.find(1, GREENWICH, NOW + HOUR + 120_000)?.passes).toHaveLength(1)
  expect(asked()).toEqual([1])
})

test('asks about many one at a time, in order, and one with an open card goes first', () => {
  const all = [1, 2, 3, 4]
  expect(predictor.findAll(all, GREENWICH, NOW)).toMatchObject({ passes: [], isDone: false })
  expect(asked()).toEqual([1])
  predictor.find(4, GREENWICH, NOW)
  answer(NOW + 3 * HOUR)
  expect(asked()).toEqual([1, 4])
  answer(NOW + 2 * HOUR)
  answer()
  // Asking again does not repeat anything.
  predictor.findAll(all, GREENWICH, NOW)
  expect(asked()).toEqual([1, 4, 2, 3])
  answer(NOW + HOUR)

  const { passes, isDone, until } = predictor.findAll(all, GREENWICH, NOW)
  expect(isDone).toBe(true)
  expect(passes.map(({ catalogueNumber }) => catalogueNumber)).toEqual([3, 4, 1])
  expect(until).toBe(Date.parse('2027-01-05T12:00:00Z'))
  expect(predictor.findAll([1], GREENWICH, NOW).passes).toHaveLength(1)
  expect(asked()).toHaveLength(4)
})

test('a late answer for another place, or for older data, is ignored', () => {
  predictor.find(1, PARIS, NOW)
  const [late] = ask.mock.calls[0] ?? []
  if (!late) throw new Error('Nothing was asked')
  predictor.find(1, GREENWICH, NOW)
  const prediction = { catalogueNumber: 1, from: NOW, until: NOW, passes: [] }
  const { round } = late
  expect(predictor.receive({ type: 'predicted', round, prediction }, NOW)).toBe(false)
  expect(predictor.find(1, GREENWICH, NOW)).toBeNull()
  expect(answer()).toBe(true)
  expect(predictor.find(1, GREENWICH, NOW)).not.toBeNull()

  predictor.reset()
  expect(answer()).toBe(false)
  expect(predictor.find(1, GREENWICH, NOW)).toBeNull()
})

test('looks further ahead every 2 hours, and shows the last answer meanwhile', () => {
  predictor.find(1, GREENWICH, NOW)
  answer(NOW + 5 * HOUR)
  const later = NOW + 2 * HOUR
  expect(predictor.find(1, GREENWICH, later)?.passes).toHaveLength(1)
  expect(ask).toHaveBeenCalledTimes(2)
  expect(ask.mock.lastCall?.[0].from).toBe(Date.parse('2026-12-29T14:00:00Z'))
})
