import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { useCameraStore } from './camera-store.ts'
import { useClockStore } from './clock-store.ts'
import { useSettingsStore } from './settings-store.ts'

const camera = () => useCameraStore.getState()

beforeEach(() => {
  useClockStore.getState().returnToLive()
  camera().close()
})
afterEach(() => useSettingsStore.getState().reset())

test('it opens without playing, every time', () => {
  camera().show('iss')
  expect(camera()).toMatchObject({ open: 'iss', stream: 'inside', isPlaying: false })
  camera().play()
  camera().close()
  camera().show('iss')
  expect(camera().isPlaying).toBe(false)
})

test('another camera takes its place, and stops the video', () => {
  camera().show('iss')
  camera().play()
  camera().show('goes-19')
  expect(camera()).toMatchObject({ open: 'goes-19', isPlaying: false })
})

test('asking for the one that is open changes nothing', () => {
  camera().show('iss')
  camera().choose('forward')
  camera().play()
  camera().show('iss')
  expect(camera()).toMatchObject({ stream: 'forward', isPlaying: true })
})

test('changing the stream goes on playing', () => {
  camera().show('iss')
  camera().play()
  camera().choose('forward')
  expect(camera()).toMatchObject({ stream: 'forward', isPlaying: true })
})

describe('it stops by itself', () => {
  beforeEach(() => {
    camera().show('iss')
    camera().play()
  })

  test('when the clock moves, and does not start again when it is back', () => {
    useClockStore.getState().jump(new Date('2027-01-01T00:00:00Z'))
    expect(camera()).toMatchObject({ open: 'iss', isPlaying: false, stoppedBy: 'clock' })
    useClockStore.getState().returnToLive()
    expect(camera()).toMatchObject({ isPlaying: false, stoppedBy: null })
  })

  test('when a dialog covers it, and says so until it plays again', () => {
    camera().stop('dialog')
    expect(camera()).toMatchObject({ open: 'iss', isPlaying: false, stoppedBy: 'dialog' })
    camera().play()
    expect(camera().stoppedBy).toBeNull()
  })

  test('in Kid mode', () => {
    useSettingsStore.getState().change({ kidMode: true })
    expect(camera().isPlaying).toBe(false)
  })

  test('without a connection', () => {
    window.dispatchEvent(new Event('offline'))
    expect(camera().isPlaying).toBe(false)
  })
})

test('a dialog has nothing to stop while no video plays', () => {
  camera().stop('dialog')
  expect(camera().stoppedBy).toBeNull()
  camera().show('goes-18')
  camera().stop('dialog')
  expect(camera().stoppedBy).toBeNull()
})
