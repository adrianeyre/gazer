import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { SatelliteAnswer, SatelliteTask } from '../data/satellites/messages.ts'
import type { OrbitalDataResult } from '../data/satellites/orbital-data-source.ts'
import type { SatelliteGroup } from '../data/satellites/celestrak.ts'
import STATIONS from '../data/satellites/stations.fixture.csv?raw'
import { createSatelliteWork } from '../workers/satellite-work.ts'
import { useClockStore } from './clock-store.ts'
import { useObserverStore } from './observer-store.ts'
import {
  findAllPasses,
  findPasses,
  startSatellites,
  switchCatalogue,
  useSatelliteStore,
  visitSatellites,
  type SatelliteWorker,
} from './satellite-store.ts'
import { useSelectionStore } from './selection-store.ts'

const START = new Date('2026-12-29T12:00:00.000Z').getTime()
const MINUTE = 60_000
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }

const ok = (fetchedAt = START, csv = STATIONS): OrbitalDataResult => ({
  status: 'ok',
  csv,
  fetchedAt,
  lastError: null,
})
const UNAVAILABLE = { status: 'unavailable', retryAt: START, lastError: 'HTTP 403' } as const

const getGroup = vi.fn<(group: SatelliteGroup) => Promise<OrbitalDataResult>>()
const release = vi.fn<(group: SatelliteGroup) => Promise<void>>()
const terminate = vi.fn<() => void>()
let failWorker = () => {}
let stop = () => {}

/** Does the worker's job on this thread, answering a moment later as a real one does. */
function startWorker(): SatelliteWorker {
  const work = createSatelliteWork()
  let listen: ((event: { data: SatelliteAnswer }) => void) | undefined
  return {
    postMessage: (task: SatelliteTask) => {
      const data = work(structuredClone(task))
      if (data) setTimeout(() => listen?.({ data: structuredClone(data) }), 1)
    },
    addEventListener: (
      type: 'message' | 'error',
      listener: NonNullable<typeof listen> | (() => void),
    ) => {
      if (type === 'message') listen = listener
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it takes no event
      else failWorker = listener as () => void
    },
    terminate,
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: START })
  useClockStore.getState().returnToLive()
  useObserverStore.getState().choosePlace(GREENWICH)
  getGroup.mockReset().mockResolvedValue(ok())
  release.mockReset().mockResolvedValue()
  terminate.mockReset()
})

afterEach(() => {
  stop()
  switchCatalogue(false)
  useSelectionStore.getState().clear()
  useObserverStore.getState().forgetPlace()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const start = () => {
  stop = startSatellites({ source: { getGroup, release }, startWorker })
}
const wait = (ms = 10) => vi.advanceTimersByTimeAsync(ms)
const find = () => {
  const { place } = useObserverStore.getState()
  const names: string[] = []
  if (place) visitSatellites(place, new Date(), ({ name }) => names.push(name))
  return names
}

test('loads both groups, and then finds where the satellites are', async () => {
  start()
  await wait()
  expect(getGroup.mock.calls.map(([group]) => group)).toEqual(['stations', 'visual'])
  const { satellites, fetchedAt, isUnavailable } = useSatelliteStore.getState()
  expect([...satellites.values()].map(({ name }) => name)).toEqual(['SARAMAGO', 'Tiangong', 'ISS'])
  expect(fetchedAt).toEqual({ stations: START, visual: START })
  expect(isUnavailable).toBe(false)

  expect(find()).toEqual([])
  const { answers } = useSatelliteStore.getState()
  await wait()
  // This is what asks for the sky to be drawn again.
  expect(useSatelliteStore.getState().answers).toBeGreaterThan(answers)
  expect(find()).toHaveLength(3)
})

test('one group shows without waiting for the other', async () => {
  getGroup.mockImplementation((group) =>
    group === 'stations' ? Promise.resolve(ok()) : new Promise(() => {}),
  )
  start()
  await wait()
  expect(useSatelliteStore.getState().satellites.size).toBe(3)
})

test('waits for a place, and while the page is hidden', async () => {
  useObserverStore.getState().forgetPlace()
  start()
  await wait()
  expect(getGroup).not.toHaveBeenCalled()

  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  useObserverStore.getState().choosePlace(GREENWICH)
  await wait(10 * MINUTE)
  expect(getGroup).not.toHaveBeenCalled()

  visibility.mockReturnValue('visible')
  document.dispatchEvent(new Event('visibilitychange'))
  await wait()
  expect(getGroup).toHaveBeenCalledTimes(2)
})

test('newer data replaces the old by itself, and the same data changes nothing', async () => {
  start()
  await wait()
  const before = useSatelliteStore.getState().satellites
  await wait(5 * MINUTE)
  expect(getGroup).toHaveBeenCalledTimes(4)
  expect(useSatelliteStore.getState().satellites).toBe(before)

  getGroup.mockResolvedValue(ok(START + MINUTE))
  await wait(5 * MINUTE)
  expect(useSatelliteStore.getState().fetchedAt.stations).toBe(START + MINUTE)
  expect(useSatelliteStore.getState().satellites.get(25544)?.fetchedAt).toBe(START + MINUTE)
})

test('says so when there is no data at all, and recovers', async () => {
  getGroup.mockResolvedValue(UNAVAILABLE)
  start()
  await wait()
  expect(useSatelliteStore.getState().isUnavailable).toBe(true)

  getGroup.mockResolvedValue(ok())
  await wait(5 * MINUTE)
  expect(useSatelliteStore.getState()).toMatchObject({ isUnavailable: false })
})

test('says so when the worker cannot run', async () => {
  start()
  failWorker()
  await wait()
  expect(useSatelliteStore.getState().isUnavailable).toBe(true)
})

test('stopping ends the worker and forgets the satellites', async () => {
  start()
  await wait()
  stop()
  expect(terminate).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
  expect(useSatelliteStore.getState().satellites.size).toBe(0)
  expect(find()).toEqual([])
})

describe('Visible Passes', () => {
  test('are found by the worker, for one satellite or for all, from the present', async () => {
    start()
    await wait()
    useClockStore.getState().jump(new Date(START + 3 * 24 * 60 * MINUTE))
    expect(findPasses(25_544, GREENWICH)).toBeNull()
    const { predictions, answers } = useSatelliteStore.getState()
    await wait()
    expect(useSatelliteStore.getState().predictions).toBeGreaterThan(predictions)
    // The sky does not need drawing again for this.
    expect(useSatelliteStore.getState().answers).toBe(answers)
    const [first] = findPasses(25_544, GREENWICH)?.passes ?? []
    expect(new Date(first?.end.time ?? 0).toJSON()).toMatch(/^2026-12-30T05:45/)

    expect(findAllPasses(GREENWICH)?.isDone).toBe(false)
    await wait()
    const all = findAllPasses(GREENWICH)
    expect(all?.isDone).toBe(true)
    expect(all?.passes).toContainEqual(first)
    const starts = all?.passes.map((pass) => pass.start.time) ?? []
    expect(starts).toEqual(starts.toSorted((a, b) => a - b))
    expect(findAllPasses(GREENWICH, { areStationsOnly: true })?.isDone).toBe(true)
  })

  test('are found again from newer data, and are forgotten at the end', async () => {
    start()
    await wait()
    findPasses(25_544, GREENWICH)
    await wait()
    getGroup.mockResolvedValue(ok(START + MINUTE))
    await wait(5 * MINUTE)
    expect(findPasses(25_544, GREENWICH)).toBeNull()
    await wait()
    expect(findPasses(25_544, GREENWICH)).not.toBeNull()
    stop()
    expect(findPasses(25_544, GREENWICH)).toBeNull()
    expect(findAllPasses(GREENWICH)).toBeNull()
  })
})

const asked = () => getGroup.mock.calls.filter(([group]) => group === 'active').length
const names = () => [...useSatelliteStore.getState().satellites.values()].map(({ name }) => name)
const answerWith = (catalogue: OrbitalDataResult) =>
  getGroup.mockImplementation(async (group) => (group === 'active' ? catalogue : ok()))

describe('the full catalogue', () => {
  const [header = '', issRow = '', , , , , saramagoRow = ''] = STATIONS.split('\r\n')
  const STARLINK = saramagoRow.replace('SARAMAGO', 'STARLINK-1008').replace(',100000,', ',44714,')
  const CATALOGUE = [header, issRow, saramagoRow, STARLINK, ''].join('\r\n')
  beforeEach(() => answerWith(ok(START, CATALOGUE)))

  test('is not asked for until it is switched on', async () => {
    expect(useSatelliteStore.getInitialState().wantsCatalogue).toBe(false)
    start()
    await wait(10 * MINUTE)
    expect(asked()).toBe(0)

    switchCatalogue(true)
    await wait()
    expect(asked()).toBe(1)
    expect(names()).toEqual(['SARAMAGO', 'Tiangong', 'ISS', 'STARLINK-1008'])
    expect(useSatelliteStore.getState().satellites.get(44_714)).toMatchObject({
      kind: 'starlink',
      isBright: false,
    })
    find()
    await wait()
    expect(find()).toEqual(['STARLINK-1008', 'SARAMAGO', 'Tiangong', 'ISS'])
  })

  test('is remembered, and waits until the default satellites are in', async () => {
    switchCatalogue(true)
    expect(localStorage.getItem('gazer:full-catalogue')).toBe('true')
    start()
    await wait()
    expect(getGroup.mock.calls.map(([group]) => group)).toEqual(['stations', 'visual', 'active'])
  })

  test('goes when it is switched off, with its memory and the card of one of its own', async () => {
    switchCatalogue(true)
    start()
    await wait()
    const { select } = useSelectionStore.getState()
    select({ kind: 'satellite', catalogueNumber: 44_714 })
    switchCatalogue(false)
    await wait()
    expect(names()).toEqual(['SARAMAGO', 'Tiangong', 'ISS'])
    expect(useSatelliteStore.getState().fetchedAt).not.toHaveProperty('active')
    expect(release).toHaveBeenCalledWith('active')
    expect(useSelectionStore.getState().selected).toBeNull()
    await wait(10 * MINUTE)
    expect(asked()).toBe(1)

    // One that is there by default keeps its card.
    switchCatalogue(true)
    await wait()
    select({ kind: 'satellite', catalogueNumber: 25_544 })
    switchCatalogue(false)
    await wait()
    expect(useSelectionStore.getState().selected).not.toBeNull()
  })

  test('switched off during its download, it never shows', async () => {
    start()
    await wait()
    getGroup.mockImplementation(
      () => new Promise((resolve) => setTimeout(resolve, 1000, ok(START, CATALOGUE))),
    )
    switchCatalogue(true)
    await wait(500)
    switchCatalogue(false)
    await wait(1000)
    expect(names()).toEqual(['SARAMAGO', 'Tiangong', 'ISS'])
    // The second time is what frees the download that came too late.
    expect(release).toHaveBeenCalledTimes(2)
  })

  test('when it is refused, the default satellites keep working and it is tried again', async () => {
    answerWith({ ...UNAVAILABLE, retryAt: START + 15 * MINUTE })
    start()
    await wait()
    find()
    await wait()
    switchCatalogue(true)
    await wait()
    expect(find()).toEqual(['SARAMAGO', 'Tiangong', 'ISS'])
    expect(useSatelliteStore.getState()).toMatchObject({
      isUnavailable: false,
      catalogueRetryAt: START + 15 * MINUTE,
    })

    answerWith(ok(START, CATALOGUE))
    await wait(5 * MINUTE)
    expect(useSatelliteStore.getState().catalogueRetryAt).toBeNull()
    expect(names()).toContain('STARLINK-1008')
  })

  test('while it loads, the satellites from before still show', async () => {
    start()
    await wait()
    find()
    await wait()
    switchCatalogue(true)
    // The download is in, but the worker has not answered.
    await wait(0)
    expect(find()).toEqual(['SARAMAGO', 'Tiangong', 'ISS'])
  })
})
