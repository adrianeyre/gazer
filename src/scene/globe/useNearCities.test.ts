import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useCityStore } from '../../store/city-store.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useQuizStore } from '../../store/quiz-store.ts'
import { useNearCities } from './useNearCities.ts'

const fetching = vi.fn<typeof fetch>()
const failed = () => new Response('', { status: 503 })
const goTo = (altitude: number) => act(() => useGlobeStore.getState().lookAt({ altitude }))

beforeEach(() => {
  vi.stubGlobal('fetch', fetching)
  fetching.mockImplementation(() => Promise.resolve(failed()))
  useCityStore.setState({ ...useCityStore.getInitialState() })
  useLayerStore.getState().reset()
  useGlobeStore.getState().lookAt({ altitude: 2.4 })
})
afterEach(() => {
  fetching.mockReset()
  vi.unstubAllGlobals()
})

test('downloads the list only once the globe is near enough', async () => {
  const { result } = renderHook(useNearCities)
  goTo(1.5)
  expect(fetching).not.toHaveBeenCalled()
  goTo(1)
  goTo(0.5)
  expect(fetching).toHaveBeenCalledTimes(1)
  await waitFor(() => expect(result.current).toBe(true))
})

test('says that it failed only while Cities would show, and tries again on coming back', async () => {
  const { result } = renderHook(useNearCities)
  goTo(1)
  await waitFor(() => expect(result.current).toBe(true))
  goTo(2)
  expect(result.current).toBe(false)
  goTo(1)
  expect(fetching).toHaveBeenCalledTimes(2)
  await waitFor(() => expect(result.current).toBe(true))
})

test('downloads nothing while Cities are switched off', () => {
  act(() => useLayerStore.getState().toggle('cities'))
  renderHook(useNearCities)
  goTo(0.5)
  expect(fetching).not.toHaveBeenCalled()
})

test('downloads nothing for a round of the quiz, which hides Cities', () => {
  useQuizStore.setState({ stage: 'asking' })
  renderHook(useNearCities)
  goTo(0.5)
  expect(fetching).not.toHaveBeenCalled()
  act(() => useQuizStore.getState().close())
  expect(fetching).toHaveBeenCalledTimes(1)
})
