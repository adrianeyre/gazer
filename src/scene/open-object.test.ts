import { afterEach, expect, test } from 'vitest'
import { useDetailStore } from '../store/detail-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { useViewStore } from '../store/view-store.ts'
import { openObject } from './open-object.ts'

afterEach(() => {
  useViewStore.getState().choose('sky')
  useSelectionStore.getState().clear()
})

test.each([
  { kind: 'body', name: 'Mars' },
  { kind: 'earth' },
  { kind: 'satellite', catalogueNumber: 20_580 },
  { kind: 'aircraft', id: 'abc123', name: 'BAW117' },
] as const)('a tap on %j opens its card and flies to it', (object) => {
  openObject(object)
  expect(useSelectionStore.getState().selected).toEqual(object)
  expect(useViewStore.getState().view).toBe('detail')
  expect(useDetailStore.getState().object).toEqual(object)
})

test.each([
  { kind: 'star', star: 0 },
  { kind: 'constellation', id: 'Ori' },
] as const)('a tap on %j only opens its card, because there is nothing closer to see', (object) => {
  openObject(object)
  expect(useSelectionStore.getState().selected).toEqual(object)
  expect(useViewStore.getState().view).toBe('sky')
})
