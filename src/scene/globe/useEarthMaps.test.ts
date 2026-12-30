import { act, renderHook, waitFor } from '@testing-library/react'
import { Texture, TextureLoader } from 'three'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { packCoastlines } from '../../data/earth/coastline-format.ts'
import { useEarthMaps } from './useEarthMaps.ts'

const LINE = [
  { longitude: 1, latitude: 2 },
  { longitude: 3, latitude: 4 },
]
const load = vi.spyOn(TextureLoader.prototype, 'loadAsync')

beforeEach(() => {
  vi.stubGlobal('fetch', async () => new Response(packCoastlines([LINE]).slice().buffer))
})
afterEach(() => {
  load.mockReset()
  vi.unstubAllGlobals()
})

/** A texture that says when it is let go of. */
function makeTexture() {
  const texture = new Texture<HTMLImageElement>()
  const dispose = vi.spyOn(texture, 'dispose')
  return { texture, dispose }
}

test('loads the maps when the view opens, and lets go of them when it closes', async () => {
  const [day, night] = [makeTexture(), makeTexture()]
  load.mockResolvedValueOnce(day.texture).mockResolvedValueOnce(night.texture)
  const { result, unmount } = renderHook(useEarthMaps)
  await waitFor(() =>
    expect(result.current).toEqual({
      day: day.texture,
      night: night.texture,
      coastlines: [LINE],
      hasFailed: false,
    }),
  )
  expect(day.dispose).not.toHaveBeenCalled()
  unmount()
  expect(day.dispose).toHaveBeenCalledTimes(1)
  expect(night.dispose).toHaveBeenCalledTimes(1)
})

test('a map that arrives after the view has closed is let go of too', async () => {
  const late = makeTexture()
  const answer = Promise.withResolvers<Texture<HTMLImageElement>>()
  load.mockReturnValue(answer.promise)
  const { unmount } = renderHook(useEarthMaps)
  unmount()
  await act(async () => answer.resolve(late.texture))
  expect(late.dispose).toHaveBeenCalled()
})

test('says when part of the map is missing, and shows the rest', async () => {
  load.mockRejectedValue(new Error('offline'))
  const { result } = renderHook(useEarthMaps)
  await waitFor(() => expect(result.current.hasFailed).toBe(true))
  await waitFor(() => expect(result.current.coastlines).toEqual([LINE]))
  expect(result.current.day).toBeNull()
})
