import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { followPhone, NO_SENSOR_AFTER_MS } from './phone-sensor.ts'

const onReading = vi.fn<Parameters<typeof followPhone>[0]['onReading']>()
const onProblem = vi.fn<Parameters<typeof followPhone>[0]['onProblem']>()
let stop = () => {}

function follow(requestPermission?: () => Promise<PermissionState>) {
  vi.stubGlobal('DeviceOrientationEvent', requestPermission ? { requestPermission } : {})
  stop = followPhone({ onReading, onProblem })
}

const send = (type: string, values: object) =>
  window.dispatchEvent(Object.assign(new Event(type), values))

const ANGLES = { alpha: 10, beta: 90, gamma: 0 }
const IPHONE = { ...ANGLES, webkitCompassHeading: 350, webkitCompassAccuracy: 12 }

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

test('an Android phone measures its angles from north', () => {
  follow()
  // This one is measured from wherever the phone faced at first.
  send('deviceorientation', { ...ANGLES, absolute: false })
  expect(onReading).not.toHaveBeenCalled()

  send('deviceorientationabsolute', { ...ANGLES, absolute: true })
  expect(onReading).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ...ANGLES, compass: null }),
  )
})

test('an iPhone is asked for permission at once, and then has a separate compass', async () => {
  const request = vi.fn<() => Promise<PermissionState>>(async () => 'granted')
  follow(request)
  // Waiting for anything first would lose the tap.
  expect(request).toHaveBeenCalledOnce()
  await vi.advanceTimersByTimeAsync(0)

  send('deviceorientation', IPHONE)
  expect(onReading).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ ...ANGLES, compass: { heading: 350, accuracy: 12 } }),
  )
})

test.each([
  ['refused', async () => 'denied' as const],
  ['not asked, for want of a tap', () => Promise.reject(new Error('NotAllowedError'))],
])('says so when permission is %s', async (_, request) => {
  follow(request)
  await vi.advanceTimersByTimeAsync(NO_SENSOR_AFTER_MS * 2)
  expect(onProblem).toHaveBeenCalledExactlyOnceWith('refused')

  send('deviceorientation', IPHONE)
  expect(onReading).not.toHaveBeenCalled()
})

test('says so when there is no sensor', () => {
  follow()
  // A computer may send one empty event.
  send('deviceorientationabsolute', { alpha: null, beta: null, gamma: null, absolute: true })
  expect(onProblem).not.toHaveBeenCalled()
  vi.advanceTimersByTime(NO_SENSOR_AFTER_MS)
  expect(onProblem).toHaveBeenCalledExactlyOnceWith('unavailable')
})

test('says so when the browser has no such thing', () => {
  vi.stubGlobal('DeviceOrientationEvent', undefined)
  stop = followPhone({ onReading, onProblem })
  expect(onProblem).toHaveBeenCalledExactlyOnceWith('unavailable')
})

test('a phone that has answered may then be still for as long as it likes', () => {
  follow()
  send('deviceorientationabsolute', ANGLES)
  vi.advanceTimersByTime(NO_SENSOR_AFTER_MS * 10)
  expect(onProblem).not.toHaveBeenCalled()
})

test('nothing is reported after it is stopped, even if permission comes later', async () => {
  follow(async () => 'granted')
  stop()
  await vi.advanceTimersByTimeAsync(NO_SENSOR_AFTER_MS)
  send('deviceorientation', IPHONE)
  expect(onReading).not.toHaveBeenCalled()
  expect(onProblem).not.toHaveBeenCalled()
})
