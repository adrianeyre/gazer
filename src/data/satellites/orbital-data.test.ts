import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createFakeStore } from '../fake-store.ts'
import type { Store } from '../store.ts'
import { checkCsv, type SatelliteGroup } from './celestrak.ts'
import { createOrbitalDataSource } from './orbital-data-source.ts'
import STATIONS from './stations.fixture.csv?raw'

const START = new Date('2026-12-29T12:00:00.000Z')
const MINUTE = 60 * 1000
const HOUR = 60 * MINUTE

const broken = async () => {
  throw new Error('storage is blocked')
}

const celesTrak = vi.fn<(url: string) => Promise<Response>>()
const succeed = async () => new Response(STATIONS)
const refuse = async () => new Response('Forbidden', { status: 403 })

/** Stands for the site's own server, which has no copy unless a test publishes one. */
const site = vi.fn<(url: string) => Promise<Response>>()
const noCopy = async () => new Response('<!doctype html>')

beforeEach(() => {
  vi.useFakeTimers({ now: START })
  celesTrak.mockReset().mockImplementation(succeed)
  site.mockReset().mockImplementation(noCopy)
  vi.stubGlobal('fetch', async (url: string) => (url.startsWith('/') ? site : celesTrak)(url))
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** Each call stands for loading the page, so only the store is kept from the one before. */
function loadPage(store: Store = createFakeStore()) {
  const { getGroup } = createOrbitalDataSource(store)
  return (group: SatelliteGroup = 'stations') => getGroup(group)
}

describe('a good download', () => {
  test('is the CSV unchanged, with when it was fetched', async () => {
    expect(await loadPage()()).toEqual({
      status: 'ok',
      csv: STATIONS,
      fetchedAt: START.getTime(),
      lastError: null,
    })
    expect(STATIONS).toContain(',100000,') // SARAMAGO has a 6-digit catalogue number
    expect(celesTrak.mock.calls[0]?.[0]).toBe(
      'https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=csv',
    )
  })

  test('is kept for 2 hours, including after a reload', async () => {
    const store = createFakeStore()
    await loadPage(store)()
    vi.advanceTimersByTime(2 * HOUR - 1)
    const get = loadPage(store)
    expect(await get()).toMatchObject({ csv: STATIONS, fetchedAt: START.getTime() })
    expect(celesTrak).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    expect(await get()).toMatchObject({ fetchedAt: START.getTime() + 2 * HOUR })
    expect(celesTrak).toHaveBeenCalledTimes(2)
  })

  test('is fetched once for calls at the same moment', async () => {
    const get = loadPage()
    await Promise.all([get(), get()])
    expect(celesTrak).toHaveBeenCalledTimes(1)
  })

  test('is used by a tab that was already open', async () => {
    const store = createFakeStore()
    const [first, second] = [loadPage(store), loadPage(store)]
    await first()
    vi.advanceTimersByTime(2 * HOUR)
    await second()
    expect(await first()).toMatchObject({ fetchedAt: START.getTime() + 2 * HOUR })
    expect(celesTrak).toHaveBeenCalledTimes(2)
  })
})

test.each(['visual', 'active'] as const)(
  'the %s group is fetched under its own name, and separately',
  async (group) => {
    const get = loadPage()
    await get()
    await get(group)
    expect(celesTrak.mock.calls[1]?.[0]).toContain(`GROUP=${group}&`)
  },
)

describe('when CelesTrak refuses', () => {
  test('it is not asked for 15 minutes, then for twice as long, up to 2 hours', async () => {
    celesTrak.mockImplementation(refuse)
    const store = createFakeStore()
    let calls = 0
    for (const minutes of [15, 30, 60, 120, 120]) {
      calls += 1
      // oxlint-disable no-await-in-loop -- each request depends on the one before
      expect(await loadPage(store)()).toEqual({
        status: 'unavailable',
        retryAt: Date.now() + minutes * MINUTE,
        lastError: 'HTTP 403',
      })
      vi.advanceTimersByTime(minutes * MINUTE - 1)
      // Not even a reload asks again before then.
      expect(await loadPage(store)()).toMatchObject({ status: 'unavailable' })
      // oxlint-enable no-await-in-loop
      expect(celesTrak).toHaveBeenCalledTimes(calls)
      vi.advanceTimersByTime(1)
    }
    celesTrak.mockImplementation(succeed)
    expect(await loadPage(store)()).toMatchObject({ status: 'ok', lastError: null })
  })

  test('the last download is used, with its own fetch time and the reason', async () => {
    const store = createFakeStore()
    await loadPage(store)()
    vi.advanceTimersByTime(2 * HOUR)
    celesTrak.mockImplementation(refuse)
    expect(await loadPage(store)()).toEqual({
      status: 'ok',
      csv: STATIONS,
      fetchedAt: START.getTime(),
      lastError: 'HTTP 403',
    })
  })

  test('a longer Retry-After is honoured', async () => {
    celesTrak.mockResolvedValue(
      new Response('', { status: 429, headers: { 'Retry-After': '3600' } }),
    )
    expect(await loadPage()()).toMatchObject({ retryAt: START.getTime() + HOUR })
  })
})

describe('the copy published with the site', () => {
  const COPY = { csv: STATIONS, fetchedAt: START.getTime() - 30 * HOUR }
  const publish = async () => Response.json(COPY)

  test('is used when CelesTrak fails and there is no download', async () => {
    celesTrak.mockImplementation(refuse)
    site.mockImplementation(publish)
    const get = loadPage()
    expect(await get()).toEqual({ status: 'ok', lastError: 'HTTP 403', ...COPY })
    expect(site).toHaveBeenCalledWith('/orbital-data/stations.json')
    // Asking again needs neither.
    expect(await get()).toMatchObject(COPY)
    expect(site).toHaveBeenCalledTimes(1)
    expect(celesTrak).toHaveBeenCalledTimes(1)
  })

  test('gives way to CelesTrak as soon as it answers', async () => {
    celesTrak.mockImplementation(refuse)
    site.mockImplementation(publish)
    const store = createFakeStore()
    await loadPage(store)()
    vi.advanceTimersByTime(15 * MINUTE)
    celesTrak.mockImplementation(succeed)
    expect(await loadPage(store)()).toMatchObject({ fetchedAt: START.getTime() + 15 * MINUTE })
  })

  test('is not used while there is a download, however old', async () => {
    site.mockImplementation(publish)
    const store = createFakeStore()
    await loadPage(store)()
    vi.advanceTimersByTime(20 * 24 * HOUR)
    celesTrak.mockImplementation(refuse)
    expect(await loadPage(store)()).toMatchObject({ fetchedAt: START.getTime() })
    expect(site).not.toHaveBeenCalled()
  })

  test.each([
    ['cut short', () => Response.json({ ...COPY, csv: STATIONS.slice(0, -40) })],
    ['without its time', () => Response.json({ csv: STATIONS })],
    ['missing', () => new Response('', { status: 404 })],
  ])('is not used if it is %s', async (_, copy) => {
    celesTrak.mockImplementation(refuse)
    site.mockImplementation(async () => copy())
    expect(await loadPage()()).toMatchObject({ status: 'unavailable', lastError: 'HTTP 403' })
  })

  test('never stands in for the full catalogue', async () => {
    celesTrak.mockImplementation(refuse)
    expect(await loadPage()('active')).toMatchObject({ status: 'unavailable' })
    expect(site).not.toHaveBeenCalled()
  })
})

test('truncated data is an error, and the last download is used', async () => {
  const get = loadPage()
  await get()
  vi.advanceTimersByTime(2 * HOUR)
  celesTrak.mockResolvedValue(new Response(STATIONS.slice(0, -40)))
  expect(await get()).toMatchObject({ csv: STATIONS, lastError: 'CSV is cut short' })
})

test('a store that fails does not stop the page, which still waits after an error', async () => {
  const get = loadPage({ get: broken, set: broken })
  expect(await get()).toMatchObject({ status: 'ok' })
  vi.advanceTimersByTime(2 * HOUR)
  celesTrak.mockImplementation(refuse)
  await get()
  expect(await get()).toMatchObject({ status: 'ok', csv: STATIONS })
  expect(celesTrak).toHaveBeenCalledTimes(2)
})

test('a stored value in an unknown form is ignored', async () => {
  const store = createFakeStore()
  await store.set('orbital-data:stations', { nextRequestAt: START.getTime() + HOUR })
  expect(await loadPage(store)()).toMatchObject({ status: 'ok' })
})

test('a wait left behind by a wrong clock is ignored', async () => {
  const store = createFakeStore()
  vi.setSystemTime(new Date('2036-01-01T00:00:00Z'))
  await loadPage(store)()
  vi.setSystemTime(START)
  await loadPage(store)()
  expect(celesTrak).toHaveBeenCalledTimes(2)
})

describe('checkCsv', () => {
  const [header = '', first = '', ...rest] = STATIONS.trimEnd().split('\r\n')
  const csv = (...rows: string[]) => [header, ...rows, ''].join('\r\n')

  test('accepts the recorded data, either line ending, and a quoted comma in a name', () => {
    expect(() => checkCsv(STATIONS, 5)).not.toThrow()
    expect(() => checkCsv(STATIONS.replaceAll('\r', ''), 5)).not.toThrow()
    expect(() => checkCsv(csv(first.replace('ISS (ZARYA)', '"ISS, ZARYA"')), 1)).not.toThrow()
  })

  test.each([
    ['nothing', '', 'cut short'],
    ['a web page', '<html>\n</html>\n', 'lacks a column'],
    ['a missing column', STATIONS.replace('BSTAR', 'OTHER'), 'lacks a column'],
    ['too few satellites', csv(first), 'too few'],
    ['a last row with no line ending', STATIONS.trimEnd(), 'cut short'],
    ['a row with a value missing', csv(first.replace(',U,', ','), ...rest), 'malformed row'],
    ['a value that is not a number', csv(first.replace('51.6', 'x'), ...rest), 'malformed row'],
    ['an impossible date', csv(first.replace('-12-28T', '-13-28T'), ...rest), 'malformed row'],
    [
      'a letter in a catalogue number',
      csv(first.replace(',25544,', ',A5544,'), ...rest),
      'malformed row',
    ],
    ['a blank row in the middle', csv(first, '', ...rest), 'malformed row'],
  ])('rejects %s', (_, text, reason) => {
    expect(() => checkCsv(text, 5)).toThrow(reason)
  })
})

describe('a group that is released', () => {
  test('is not downloaded again within 2 hours, as the device has it', async () => {
    const { getGroup, release } = createOrbitalDataSource(createFakeStore())
    await getGroup('stations')
    await release('stations')
    vi.advanceTimersByTime(2 * HOUR - 1)
    expect(await getGroup('stations')).toMatchObject({
      csv: STATIONS,
      fetchedAt: START.getTime(),
    })
    expect(celesTrak).toHaveBeenCalledTimes(1)
  })

  test('is not downloaded again either if the device cannot keep it', async () => {
    const { getGroup, release } = createOrbitalDataSource({ get: broken, set: broken })
    await getGroup('stations')
    await release('stations')
    expect(await getGroup('stations')).toMatchObject({ csv: STATIONS })
    expect(celesTrak).toHaveBeenCalledTimes(1)
  })

  test('no longer takes up memory', async () => {
    const store = createFakeStore()
    const { getGroup, release } = createOrbitalDataSource(store)
    await getGroup('stations')
    await release('stations')
    // With nothing in memory, it can only go by what the device has, which is now gone.
    await store.set('orbital-data:stations', null)
    await getGroup('stations')
    expect(celesTrak).toHaveBeenCalledTimes(2)
  })
})
