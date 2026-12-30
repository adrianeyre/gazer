import { MathUtils, Quaternion, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { shortestTurn, toRadians } from '../astro/angles.ts'
import { createRandom } from '../astro/random.fixture.ts'
import type { PhoneReading } from '../data/phone-sensor.ts'
import {
  createPhoneTracker,
  easeAttitude,
  northFromCompass,
  toAttitude,
  toView,
} from './phone-direction.ts'

const UP = new Vector3(0, 1, 0)

type AngleList = readonly [alpha: number, beta: number, gamma: number]

const android = ([alpha, beta, gamma]: AngleList): PhoneReading => ({
  alpha,
  beta,
  gamma,
  compass: null,
  time: 0,
})

/**
 * What iOS 27 was measured to report: the turn about the vertical that is left once the phone has
 * been laid flat by the shortest way, or for a phone facing down, the same once it is turned over.
 * This is worked out from that description, not from the formula in the code.
 */
function iPhoneHeading(attitude: Quaternion): number {
  const phone = attitude.clone()
  const screen = () => UP.clone().applyQuaternion(phone)
  // Turn it over about its long axis, which points north when it lies flat.
  if (screen().y < -Math.SQRT1_2) {
    phone.multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, -1), Math.PI))
  }
  const flat = new Quaternion().setFromUnitVectors(screen(), UP).multiply(phone)
  const top = new Vector3(0, 0, -1).applyQuaternion(flat)
  return MathUtils.euclideanModulo(MathUtils.radToDeg(Math.atan2(top.x, -top.z)), 360)
}

/** An iPhone that measures `alpha` from `start` degrees round, held at these angles from north. */
function iPhone(
  [alpha, beta, gamma]: AngleList,
  { start = 77, time = 0, accuracy = 10, compassError = 0 } = {},
): PhoneReading {
  const heading = iPhoneHeading(toAttitude({ alpha, beta, gamma })) + compassError
  return {
    alpha: MathUtils.euclideanModulo(alpha - start, 360),
    beta,
    gamma,
    compass: { heading: MathUtils.euclideanModulo(heading, 360), accuracy },
    time,
  }
}

/** Where the view points, on a page turned by `screenAngle`. */
const viewOf = (reading: PhoneReading, screenAngle = 0) =>
  toView(createPhoneTracker()(reading).attitude, screenAngle, 0)

const PORTRAIT = 0
/** The top of the phone is to the left. */
const LEFT = 90
/** The top of the phone is to the right. */
const RIGHT = 270

/** Moves a phone through these angles, 60 times a second, and gives how far off it ends up. */
function errorsAlong(
  poses: readonly AngleList[],
  options: (index: number) => Parameters<typeof iPhone>[1] = () => ({}),
) {
  const track = createPhoneTracker()
  return poses.map((angles, index) => {
    const { attitude } = track(iPhone(angles, { time: (index * 1000) / 60, ...options(index) }))
    return MathUtils.radToDeg(attitude.angleTo(toAttitude(android(angles))))
  })
}

function poorAfter(accuracies: readonly number[]) {
  const tracker = createPhoneTracker()
  return accuracies.map(
    (accuracy, index) => tracker(iPhone([0, 90, 0], { accuracy, time: index * 500 })).isCompassPoor,
  )
}

const facing = (degrees: number) => toAttitude({ alpha: degrees, beta: 90, gamma: 0 })
const between = (a: Quaternion, b: Quaternion) => MathUtils.radToDeg(a.angleTo(b))

describe('the view through a phone', () => {
  // The angles are worked out by hand from the axes in the W3C's specification.
  test.each([
    ['upright, to the north', PORTRAIT, [0, 90, 0], 0, 0, 0],
    ['upright, to the east', PORTRAIT, [270, 90, 0], 90, 0, 0],
    ['upright, to the west', PORTRAIT, [90, 90, 0], 270, 0, 0],
    ['tilted up', PORTRAIT, [0, 120, 0], 0, 30, 0],
    ['tilted down', PORTRAIT, [270, 60, 0], 90, -30, 0],
    ['on its left side, to the north', LEFT, [90, 0, -90], 0, 0, 0],
    ['on its left side, tilted up', LEFT, [270, 180, 60], 0, 30, 0],
    ['on its left side, tilted down', LEFT, [90, 0, -60], 0, -30, 0],
    ['on its right side, to the north', RIGHT, [270, 0, 90], 0, 0, 0],
    ['on its right side, tilted up', RIGHT, [90, 180, -60], 0, 30, 0],
    // The page has not turned, so the horizon has to lean instead.
    ['on its left side, with the page locked', PORTRAIT, [90, 0, -90], 0, 0, 90],
  ] as const)('%s', (_, screenAngle, angles, azimuth, elevation, roll) => {
    for (const reading of [android(angles), iPhone(angles)]) {
      const view = viewOf(reading, screenAngle)
      expect(shortestTurn(view.direction.azimuth - azimuth)).toBeCloseTo(0, 5)
      expect(view.direction.elevation).toBeCloseTo(elevation, 5)
      expect(view.roll).toBeCloseTo(roll, 5)
    }
  })

  test('straight up is straight up', () => {
    expect(viewOf(android([0, 180, 0])).direction.elevation).toBeCloseTo(90, 3)
  })

  test('agrees with the example of a heading in the specification', () => {
    const random = createRandom()
    for (let count = 0; count < 500; count += 1) {
      const angles = [random() * 360, random() * 360 - 180, random() * 180 - 90] as const
      const [a, b, g] = [toRadians(angles[0]), toRadians(angles[1]), toRadians(angles[2])]
      const east = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g)
      const north = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g)
      const expected = MathUtils.radToDeg(Math.atan2(east, north))
      const { azimuth } = viewOf(android(angles)).direction
      expect(shortestTurn(azimuth - expected)).toBeCloseTo(0, 4)
    }
  })

  test('a correction turns the view, across north too, without tilting it', () => {
    const attitude = toAttitude({ alpha: 5, beta: 130, gamma: 12 })
    const before = toView(attitude, 0, 0)
    for (const turn of [10, -10, 200]) {
      const after = toView(attitude, 0, turn)
      expect(shortestTurn(after.direction.azimuth - before.direction.azimuth - turn)).toBeCloseTo(0)
      expect(after.direction.elevation).toBeCloseTo(before.direction.elevation)
      expect(after.roll).toBeCloseTo(before.roll)
    }
    expect(
      toView(toAttitude({ alpha: 5, beta: 90, gamma: 0 }), 0, 10).direction.azimuth,
    ).toBeCloseTo(5)
    expect(
      toView(toAttitude({ alpha: 355, beta: 90, gamma: 0 }), 0, -10).direction.azimuth,
    ).toBeCloseTo(355)
  })
})

describe('an iPhone’s compass', () => {
  test('finds north however the phone is held', () => {
    const random = createRandom()
    for (let count = 0; count < 2000; count += 1) {
      const angles = [random() * 360, random() * 360 - 180, random() * 180 - 90] as const
      const { compass, ...reading } = iPhone(angles, { start: 77 })
      const north = northFromCompass(reading, compass?.heading ?? NaN, 77)
      expect(shortestTurn(north - 77)).toBeCloseTo(0, 3)
    }
  })

  test('does not jump as the phone sweeps from the ground, past straight up and back', () => {
    const sweep = Array.from({ length: 900 }, (_, index) => {
      const beta = 100 - 85 * Math.cos((index / 900) * 2 * Math.PI)
      return [20, beta > 180 ? beta - 360 : beta, 8] as const
    })
    const random = createRandom()
    const errors = errorsAlong(sweep, () => ({ compassError: random() * 6 - 3 }))
    expect(Math.max(...errors)).toBeLessThan(3.1)
    expect(Math.max(...errors.slice(300))).toBeLessThan(1)
  })

  const STILL = Array.from({ length: 300 }, () => [20, 100, 0] as const)

  test('one wild reading changes nothing', () => {
    const errors = errorsAlong(STILL, (index) => ({ compassError: index === 100 ? 170 : 0 }))
    expect(Math.max(...errors)).toBeLessThan(0.01)
  })

  test('a compass that has been recalibrated is believed after a moment', () => {
    const errors = errorsAlong(STILL, (index) => ({ compassError: index < 100 ? 170 : 0 }))
    expect(errors[99]).toBeCloseTo(170)
    expect(errors[150]).toBeLessThan(0.01)
  })

  test('a heading that lags behind a fast turn does not pull the view back', () => {
    const turn = Array.from({ length: 120 }, (_, index) => [index * 1.5, 100, 0] as const)
    // It is 20 degrees behind for as long as the phone turns.
    const errors = errorsAlong(turn, (index) => ({ compassError: index === 0 ? 0 : -20 }))
    expect(Math.max(...errors)).toBeLessThan(0.01)
  })

  test('ignores a heading that the phone says is not one, and finds north again after a gap', () => {
    const track = createPhoneTracker()
    const truth = toAttitude(android([20, 100, 0]))
    const errorOf = (reading: PhoneReading) =>
      MathUtils.radToDeg(track(reading).attitude.angleTo(truth))

    expect(errorOf(iPhone([20, 100, 0], { time: 0 }))).toBeLessThan(0.01)
    const invalid = iPhone([20, 100, 0], { time: 16, accuracy: -1, compassError: 90 })
    expect(errorOf(invalid)).toBeLessThan(0.01)
    // The page was hidden, and `alpha` now starts from somewhere else.
    expect(errorOf(iPhone([20, 100, 0], { time: 60_000, start: 100 }))).toBeLessThan(0.01)
  })
})

describe('poor accuracy', () => {
  test('is noticed once it lasts, and so is its end', () => {
    expect(poorAfter([10, 40, 40, 40, 40, 40, 10, 10, 10, 10, 10])).toEqual([
      ...Array.from({ length: 5 }, () => false),
      ...Array.from({ length: 5 }, () => true),
      false,
    ])
  })

  test('is not noticed when it passes', () => {
    expect(poorAfter([-1, -1, 10, 40, 40, 10, 10, 10])).not.toContain(true)
  })

  test('includes a compass with no heading at all', () => {
    expect(poorAfter([-1, -1, -1, -1, -1]).at(-1)).toBe(true)
  })
})

describe('smoothing', () => {
  const FRAME_MS = 1000 / 60
  test('is less than a tenth of a second behind a turning phone', () => {
    const DEGREES_PER_SECOND = 60
    let shown = facing(0)
    let phone = shown
    for (let frame = 1; frame <= 60; frame += 1) {
      phone = facing((frame * DEGREES_PER_SECOND) / 60)
      shown = easeAttitude(shown, phone, FRAME_MS)
    }
    expect(between(shown, phone) / DEGREES_PER_SECOND).toBeLessThan(0.1)
  })

  test('takes most of the tremble out of a phone held still', () => {
    const random = createRandom()
    let shown = facing(0)
    let shaken = 0
    let seen = 0
    for (let frame = 0; frame < 600; frame += 1) {
      const phone = facing(random() * 0.6 - 0.3)
      const next = easeAttitude(shown, phone, FRAME_MS)
      seen += between(next, shown)
      shaken += between(phone, facing(0)) * 2
      shown = next
    }
    expect(seen).toBeLessThan(shaken / 5)
  })

  test('arrives, and looks the same at any frame rate', () => {
    const settle = (frameMs: number) => {
      let shown = facing(0)
      for (let ms = 0; ms < 200; ms += frameMs) shown = easeAttitude(shown, facing(5), frameMs)
      return between(shown, facing(5))
    }
    expect(Math.abs(settle(10) - settle(20))).toBeLessThan(0.3)

    let shown = facing(0)
    const target = facing(5)
    for (let frame = 0; frame < 120; frame += 1) shown = easeAttitude(shown, target, FRAME_MS)
    expect(shown).toBe(target)
  })
})
