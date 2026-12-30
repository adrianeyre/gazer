import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createBrowserStore } from './store.ts'

beforeEach(() => vi.stubGlobal('indexedDB', new IDBFactory()))
afterEach(() => vi.unstubAllGlobals())

test('a value is still there after a reload', async () => {
  expect(await createBrowserStore().get('stations')).toBeUndefined()
  await createBrowserStore().set('stations', { csv: 'text', fetchedAt: 1 })
  expect(await createBrowserStore().get('stations')).toEqual({ csv: 'text', fetchedAt: 1 })
})

test('it rejects while storage is blocked, and tries again afterwards', async () => {
  const working = globalThis.indexedDB
  vi.stubGlobal('indexedDB', {
    open() {
      throw new DOMException('blocked', 'SecurityError')
    },
  })
  const store = createBrowserStore()
  await expect(store.get('stations')).rejects.toThrow('blocked')
  vi.stubGlobal('indexedDB', working)
  expect(await store.get('stations')).toBeUndefined()
})
