import { afterEach, beforeEach, expect, test } from 'vitest'
import { useAimStore } from './aim-store.ts'
import { useLookStore } from './look-store.ts'
import { useSelectionStore } from './selection-store.ts'

const ORION = { kind: 'constellation', id: 'Ori' } as const
const before = { azimuth: 10, elevation: 20, fieldOfView: 60 }

beforeEach(() => {
  useLookStore.setState({ direction: { azimuth: 10, elevation: 20 }, fieldOfView: 60 })
})
afterEach(() => {
  useSelectionStore.getState().clear()
  useAimStore.setState(useAimStore.getInitialState())
})

test('closing the card of a constellation zooms back out to how the sky was', () => {
  useSelectionStore.getState().select(ORION)
  useAimStore.getState().fill('Ori')
  expect(useAimStore.getState().aim).toMatchObject({ kind: 'fill', constellation: 'Ori' })
  useLookStore.setState({ direction: { azimuth: 150, elevation: 40 }, fieldOfView: 25 })
  // On to the next, it is still the view before the first that it goes back to.
  useAimStore.getState().fill('Gem')
  useSelectionStore.getState().clear()
  expect(useAimStore.getState().aim).toMatchObject({ kind: 'turn', to: before })
  expect(useAimStore.getState().before).toBeNull()
})

test('it stays where it is once someone has moved the view by hand', () => {
  useSelectionStore.getState().select(ORION)
  useAimStore.getState().fill('Ori')
  useAimStore.getState().stop()
  useAimStore.getState().keepView()
  useSelectionStore.getState().clear()
  expect(useAimStore.getState().aim).toBeNull()
})
