import { renderHook, waitFor } from '@testing-library/react'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture, TextureLoader } from 'three'
import { afterEach, beforeEach, expect, test, vi, type MockInstance } from 'vitest'
import { loadModel } from './load-model.ts'
import { useDetailAssets } from './useDetailAssets.ts'

vi.mock('./load-model.ts', () => ({ loadModel: vi.fn<() => Promise<Group>>() }))

let load: MockInstance<TextureLoader['loadAsync']>
let asked: string[] = []
const released: string[] = []

beforeEach(() => {
  asked = []
  released.length = 0
  load = vi.spyOn(TextureLoader.prototype, 'loadAsync').mockImplementation((url) => {
    asked.push(url)
    const texture = new Texture<HTMLImageElement>()
    texture.addEventListener('dispose', () => released.push(url))
    return Promise.resolve(texture)
  })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('loads only what the object needs, and lets go of all of it on leaving', async () => {
  const { result, unmount } = renderHook(() => useDetailAssets('Saturn', null, 'small'))
  expect(result.current.status).toBe('loading')
  await waitFor(() => expect(result.current.status).toBe('ready'))
  expect(result.current.surface).not.toBeNull()
  expect(result.current.rings).not.toBeNull()
  expect(asked).toHaveLength(2)
  expect(released).toEqual([])
  unmount()
  expect(released.toSorted()).toEqual(asked.toSorted())
})

test('lets go of a texture that arrives after leaving', async () => {
  const { unmount } = renderHook(() => useDetailAssets('Moon', null, 'small'))
  unmount()
  await waitFor(() => expect(released).toEqual(asked))
})

test('says so when a texture cannot be loaded, and keeps the others', async () => {
  load.mockImplementation((url) =>
    url.includes('rings')
      ? Promise.reject(new Error('offline'))
      : Promise.resolve(new Texture<HTMLImageElement>()),
  )
  const { result } = renderHook(() => useDetailAssets('Saturn', null, 'small'))
  await waitFor(() => expect(result.current.status).toBe('failed'))
  expect(result.current.surface).not.toBeNull()
  expect(result.current.rings).toBeNull()
})

test('lets go of every part of a satellite', async () => {
  // jsdom has no pictures of this kind.
  vi.stubGlobal('ImageBitmap', Map)
  const [geometry, picture] = [new BoxGeometry(), new Texture()]
  const material = new MeshStandardMaterial({ map: picture })
  const station = new Group().add(new Mesh(geometry, material))
  const parts: string[] = []
  geometry.addEventListener('dispose', () => parts.push('geometry'))
  picture.addEventListener('dispose', () => parts.push('texture'))
  material.addEventListener('dispose', () => parts.push('material'))
  vi.mocked(loadModel).mockResolvedValue(station)

  const { result, unmount } = renderHook(() => useDetailAssets('Earth', 'iss', 'small'))
  await waitFor(() => expect(result.current.model).toBe(station))
  // Behind it is the Earth.
  expect(asked[0]).toMatch(/earth-day/)
  unmount()
  expect(parts.toSorted()).toEqual(['geometry', 'material', 'texture'])
})

test('says so when a satellite cannot be loaded', async () => {
  vi.mocked(loadModel).mockRejectedValue(new Error('offline'))
  const { result } = renderHook(() => useDetailAssets('Earth', 'iss', 'small'))
  await waitFor(() => expect(result.current.status).toBe('failed'))
  expect(result.current.model).toBeNull()
})

test('the sharper pictures and what goes over them follow the first', async () => {
  const { result } = renderHook(() => useDetailAssets('Moon', null, 'large'))
  await waitFor(() => expect(asked).toHaveLength(3))
  expect(asked[0]).toMatch(/moon-2k/)
  expect(asked.slice(1).toSorted()).toEqual([
    expect.stringMatching(/moon-8k/),
    expect.stringMatching(/moon-relief/),
  ])
  await waitFor(() => expect(result.current.relief).not.toBeNull())
})

test('a sharper picture that cannot be loaded is not worth a message', async () => {
  load.mockImplementation((url) => {
    asked.push(url)
    return url.includes('2k')
      ? Promise.resolve(new Texture<HTMLImageElement>())
      : Promise.reject(new Error('offline'))
  })
  const { result } = renderHook(() => useDetailAssets('Moon', null, 'large'))
  await waitFor(() => expect(asked).toHaveLength(3))
  expect(result.current).toMatchObject({ status: 'ready', relief: null })
  expect(result.current.surface).not.toBeNull()
})
