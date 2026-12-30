import { afterEach, expect, test } from 'vitest'
import { useLandmarkStore } from './landmark-store.ts'
import { useSelectionStore } from './selection-store.ts'
import { useViewStore } from './view-store.ts'

const SATURN = { kind: 'body', name: 'Saturn' } as const

afterEach(() => {
  useSelectionStore.getState().clear()
  useLandmarkStore.getState().clear()
  useViewStore.getState().choose('sky')
})

test('a Landmark and a Sky Object are never both picked out', () => {
  useSelectionStore.getState().select(SATURN)
  useLandmarkStore.getState().pick('FR')
  expect(useSelectionStore.getState().selected).toBeNull()
  expect(useLandmarkStore.getState().picked).toBe('FR')

  useSelectionStore.getState().select(SATURN)
  expect(useLandmarkStore.getState().picked).toBeNull()
  expect(useSelectionStore.getState().selected).toEqual(SATURN)
})

test('leaving the globe lets go of the Landmark', () => {
  useViewStore.getState().choose('globe')
  useLandmarkStore.getState().pick('asia')
  useLandmarkStore.getState().point('FR')
  useViewStore.getState().choose('sky')
  expect(useLandmarkStore.getState()).toMatchObject({ picked: null, pointed: null })
})
