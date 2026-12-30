import { afterEach, expect, test, vi } from 'vitest'
import { useAimStore } from './aim-store.ts'
import { usePhoneStore } from './phone-store.ts'
import { useViewStore } from './view-store.ts'

afterEach(() => {
  useViewStore.getState().choose('sky')
  usePhoneStore.setState(usePhoneStore.getInitialState())
})

test('the Solar System View stops following, as nothing in it can be followed', () => {
  useAimStore.getState().follow()
  useViewStore.getState().choose('globe')
  expect(useAimStore.getState().aim).not.toBeNull()
  useViewStore.getState().choose('solar')
  expect(useAimStore.getState().aim).toBeNull()
})

test('the globe stops the phone from steering, as only the sky can be steered with it', () => {
  const stop = vi.fn<() => void>()
  usePhoneStore.setState({ status: 'on', stop })
  useViewStore.getState().choose('globe')
  expect(useViewStore.getState().view).toBe('globe')
  expect(stop).toHaveBeenCalledTimes(1)
})
