import { afterEach, expect, test, vi } from 'vitest'
import { oneAtATime } from './request-log.ts'

afterEach(() => vi.unstubAllGlobals())

test('work runs under a lock shared by every tab, where the browser has locks', async () => {
  const request = vi.fn<(name: string, work: () => unknown) => unknown>((_, work) => work())
  vi.stubGlobal('navigator', { locks: { request } })
  expect(await oneAtATime('stations', async () => 'done')).toBe('done')
  expect(request.mock.calls[0]?.[0]).toBe('gazer:stations')
})

test('work still runs on a page that is not secure, which has no locks', async () => {
  vi.stubGlobal('navigator', {})
  expect(await oneAtATime('stations', async () => 'done')).toBe('done')
})
