import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { registerSW } from 'virtual:pwa-register'
import { afterEach, expect, test, vi } from 'vitest'
import { keepWhatWasLoaded, startPwa } from './pwa.ts'
import { useUpdateStore } from './store/update-store.ts'
import { UpdateNotice } from './ui/UpdateNotice.tsx'

const update = vi.hoisted(() => vi.fn<(reload?: boolean) => Promise<void>>(async () => {}))
vi.mock('virtual:pwa-register', () => ({ registerSW: vi.fn<typeof registerSW>(() => update) }))

afterEach(() => {
  act(() => useUpdateStore.getState().dismiss())
  update.mockClear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** What the browser does once it has downloaded a new version. */
function findUpdate() {
  startPwa()
  act(() => vi.mocked(registerSW).mock.lastCall?.[0]?.onNeedRefresh?.())
}
const notice = () => screen.getByRole('status')

test('a new version is offered, and does nothing by itself', () => {
  render(<UpdateNotice />)
  expect(notice()).toBeEmptyDOMElement()
  findUpdate()
  expect(notice()).toHaveTextContent('A new version of Gazer is ready.')
  expect(update).not.toHaveBeenCalled()
  // Whatever someone was doing keeps the keyboard.
  expect(document.body).toHaveFocus()
})

test('it starts when someone asks for it', async () => {
  render(<UpdateNotice />)
  findUpdate()
  await userEvent.click(screen.getByRole('button', { name: 'Update now' }))
  expect(update).toHaveBeenCalledWith(true)
})

test('it can wait', async () => {
  render(<UpdateNotice />)
  findUpdate()
  await userEvent.click(screen.getByRole('button', { name: 'Later' }))
  expect(notice()).toBeEmptyDOMElement()
  expect(update).not.toHaveBeenCalled()
})

/** Something that the page has downloaded. */
const entry = (name: string, workerStart = 0): PerformanceEntry =>
  Object.create(PerformanceEntry.prototype, {
    name: { value: name },
    workerStart: { value: workerStart },
  })

test('what a first visit loaded before the service worker is asked for again, once', () => {
  const worker = Object.assign(new EventTarget(), { controller: null })
  vi.stubGlobal('navigator', { serviceWorker: worker })
  const fetched = vi.fn<typeof fetch>(async () => new Response())
  vi.stubGlobal('fetch', fetched)
  const urls = ['/assets/shapes-1.bin', '/assets/shapes-1.bin', '/favicon.svg'].map(
    (path) => `${location.origin}${path}`,
  )
  let tell: ((entries: readonly PerformanceEntry[]) => void) | undefined
  const observe = vi.fn<(options: PerformanceObserverInit) => void>()
  vi.stubGlobal(
    'PerformanceObserver',
    class {
      observe = observe
      constructor(
        whenSeen: (list: { getEntriesByType: () => readonly PerformanceEntry[] }) => void,
      ) {
        tell = (entries) => whenSeen({ getEntriesByType: () => entries })
      }
    },
  )
  keepWhatWasLoaded()
  expect(observe).not.toHaveBeenCalled()
  worker.dispatchEvent(new Event('controllerchange'))
  worker.dispatchEvent(new Event('controllerchange'))
  expect(observe.mock.calls).toEqual([[{ type: 'resource', buffered: true }]])

  tell?.([...urls, 'https://celestrak.org/assets/x'].map((name) => entry(name)))
  expect(fetched.mock.calls).toEqual([[urls[0]]])
  // One that was on its way, one that the service worker kept, and one that is here already.
  const [late, kept] = ['late.webp', 'kept.webp'].map((name) => `${location.origin}/assets/${name}`)
  tell?.([entry(late ?? ''), entry(kept ?? '', 5), entry(urls[0] ?? '')])
  expect(fetched.mock.calls).toEqual([[urls[0]], [late]])
})
