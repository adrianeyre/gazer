import { create } from 'zustand'
import type { Place } from '../astro/place.ts'
import type { SatelliteGroup } from '../data/satellites/celestrak.ts'
import { createFleet, type Sighting, type VisitSatellite } from '../data/satellites/fleet.ts'
import type { SatelliteAnswer, SatelliteTask } from '../data/satellites/messages.ts'
import { createOrbitalDataSource } from '../data/satellites/orbital-data-source.ts'
import { createPassPredictor, type AllPasses } from '../data/satellites/pass-predictor.ts'
import { DEFAULT_GROUPS, type Download } from '../data/satellites/published-copy.ts'
import type { SatelliteInfo } from '../data/satellites/satellite.ts'
import { createTrailTracker } from '../data/satellites/trail-tracker.ts'
import type { Trail } from '../data/satellites/trail.ts'
import type { Prediction } from '../data/satellites/visible-passes.ts'
import { createBrowserStore } from '../data/store.ts'
import { useClockStore } from './clock-store.ts'
import { withStorage } from './device-storage.ts'
import { useObserverStore } from './observer-store.ts'

/** How often to see whether newer data is due. CelesTrak itself is asked at most every 2 hours. */
const CHECK_EVERY_MS = 5 * 60_000

const STORAGE_KEY = 'gazer:full-catalogue'

export interface SatelliteStore {
  /** By catalogue number. */
  satellites: ReadonlyMap<number, SatelliteInfo>
  /** When the data in use came from CelesTrak, for each group that has any. */
  fetchedAt: Partial<Record<SatelliteGroup, number>>
  /** Whether there is no data at all, not even the published copy, or no working worker. */
  isUnavailable: boolean
  /** Whether the worker has failed. Only a reload brings the satellites back. */
  hasStopped: boolean
  /** Goes up with each answer from the worker, as the sky may then have more to draw. */
  answers: number
  /** Goes up whenever more is known about Visible Passes. The sky itself does not need them. */
  predictions: number
  /** Whether someone has asked for the full catalogue. This device remembers it. */
  wantsCatalogue: boolean
  /** When Gazer will ask for the full catalogue again, if it was refused and there is none to use. */
  catalogueRetryAt: number | null
}

const NOTHING_YET: Omit<SatelliteStore, 'wantsCatalogue'> = {
  satellites: new Map(),
  fetchedAt: {},
  isUnavailable: false,
  hasStopped: false,
  answers: 0,
  predictions: 0,
  catalogueRetryAt: null,
}

/** The space stations and the Bright List, and the full catalogue when someone asks for it. */
export const useSatelliteStore = create<SatelliteStore>()(() => ({
  ...NOTHING_YET,
  wantsCatalogue: withStorage((storage) => storage.getItem(STORAGE_KEY)) === 'true',
}))

/** Asks for the full catalogue, or removes it. `startSatellites` does the work. */
export function switchCatalogue(isOn: boolean) {
  withStorage((storage) => storage.setItem(STORAGE_KEY, String(isOn)))
  useSatelliteStore.setState({ wantsCatalogue: isOn })
}

// One for the whole page, so that starting twice, as React does in development, shares a request.
const celesTrakSource = createOrbitalDataSource(createBrowserStore())

/** The parts of a `Worker` that are used here. */
export interface SatelliteWorker {
  postMessage: (task: SatelliteTask) => void
  addEventListener: ((
    type: 'message',
    listen: (event: { data: SatelliteAnswer }) => void,
  ) => void) &
    ((type: 'error', listen: () => void) => void)
  terminate: () => void
}

const createWorker = (): SatelliteWorker =>
  new Worker(new URL('../workers/satellite-worker.ts', import.meta.url), { type: 'module' })

let fleet: ReturnType<typeof createFleet> | null = null
let trailTracker: ReturnType<typeof createTrailTracker> | null = null
let passPredictor: ReturnType<typeof createPassPredictor> | null = null

/** How fast the clock runs, where 1 is normal. */
function clockSpeed(): number {
  const { clock } = useClockStore.getState()
  return clock.mode === 'live' ? 1 : clock.speed
}

/**
 * Visits every satellite whose place is known, Overhead or not. The most important come last, so
 * drawing them in this order puts those on top.
 */
export function visitSatellites(place: Place, time: Date, visit: VisitSatellite) {
  fleet?.visit(place, time.getTime(), clockSpeed(), visit)
}

/** Where one satellite is, or null if that is not known. */
export function findSatellite(catalogueNumber: number, place: Place, time: Date): Sighting | null {
  return fleet?.find(catalogueNumber, place, time.getTime(), clockSpeed()) ?? null
}

/** The path of one satellite around a time, or null until the worker has found it. */
export function findTrail(catalogueNumber: number, time: Date): Trail | null {
  return trailTracker?.find(catalogueNumber, time.getTime(), clockSpeed()) ?? null
}

/*
 * Visible Passes are for people who mean to go outside, so they count from the present and not from
 * the Observer's time. Otherwise, going to one would take the earlier ones off the list.
 */

/** The coming Visible Passes of one satellite, or null until the worker has found them. */
export function findPasses(
  catalogueNumber: number,
  place: Place,
  now = Date.now(),
): Prediction | null {
  return passPredictor?.find(catalogueNumber, place, now) ?? null
}

/** The coming Visible Passes of every satellite that can have any, or of the space stations. */
export function findAllPasses(
  place: Place,
  { areStationsOnly = false, now = Date.now() } = {},
): AllPasses | null {
  const { satellites } = useSatelliteStore.getState()
  const wanted = [...satellites.values()]
    .filter(({ isBright, kind }) => isBright && (!areStationsOnly || kind === 'spaceStations'))
    .map(({ catalogueNumber }) => catalogueNumber)
    // The space stations are last, and matter most.
    .toReversed()
  return passPredictor?.findAll(wanted, place, now) ?? null
}

/** Whether there is an Observer to show satellites to, who is looking. */
const canAsk = () =>
  useObserverStore.getState().place !== null && document.visibilityState === 'visible'

/**
 * Loads the satellites and keeps their data fresh until the function it returns is called. It waits
 * for a place, and asks for nothing while the page is hidden.
 */
export function startSatellites({
  source = celesTrakSource,
  startWorker = createWorker,
}: {
  source?: ReturnType<typeof createOrbitalDataSource>
  startWorker?: () => SatelliteWorker
} = {}): () => void {
  const worker = startWorker()
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no origin
  const tell = (task: SatelliteTask) => worker.postMessage(task)
  /** How many times the worker has been told to load, and which of those the fleet is from. */
  let [lastLoad, fleetLoad] = [0, 0]
  let ownFleet: typeof fleet = null
  const ownTrailTracker = createTrailTracker((request) => tell({ ...request, load: fleetLoad }))
  trailTracker = ownTrailTracker
  const ownPredictor = createPassPredictor((request) => tell({ ...request, load: fleetLoad }))
  passPredictor = ownPredictor
  const downloads = new Map<SatelliteGroup, Download>()
  let isStopped = false
  let hasWorkerFailed = false

  worker.addEventListener('message', ({ data: answer }) => {
    if (isStopped) return
    if (answer.type === 'loaded') {
      // Until the newest are in, the satellites from before stay in use.
      if (answer.load !== lastLoad) return
      fleetLoad = lastLoad
      const loaded = createFleet(answer.slices, (request) =>
        tell({ ...request, load: answer.load }),
      )
      ownFleet = loaded
      fleet = loaded
      ownTrailTracker.reset()
      ownPredictor.reset()
      useSatelliteStore.setState(({ predictions }) => ({
        satellites: loaded.satellites,
        predictions: predictions + 1,
      }))
    } else if (answer.type === 'predicted') {
      if (answer.load !== fleetLoad || !ownPredictor.receive(answer, Date.now())) return
      useSatelliteStore.setState(({ predictions }) => ({ predictions: predictions + 1 }))
    } else if (
      answer.load === fleetLoad &&
      (answer.type === 'trailed' ? ownTrailTracker.receive(answer) : ownFleet?.receive(answer))
    ) {
      useSatelliteStore.setState(({ answers }) => ({ answers: answers + 1 }))
    }
  })
  worker.addEventListener('error', () => {
    hasWorkerFailed = true
    if (!isStopped) useSatelliteStore.setState({ isUnavailable: true, hasStopped: true })
  })

  async function updateGroup(group: SatelliteGroup) {
    const result = await source.getGroup(group)
    if (isStopped) return
    if (group === 'active') {
      // It may have been switched off since.
      if (!useSatelliteStore.getState().wantsCatalogue) {
        removeCatalogue()
        return
      }
      useSatelliteStore.setState({
        catalogueRetryAt: result.status === 'ok' ? null : result.retryAt,
      })
    }
    if (result.status !== 'ok') return
    if (downloads.get(group)?.fetchedAt === result.fetchedAt) return
    const { csv, fetchedAt } = result
    downloads.set(group, { csv, fetchedAt })
    loadAll()
  }

  function loadAll() {
    const all = [...downloads].map(([group, download]) => ({ group, ...download }))
    lastLoad += 1
    tell({ type: 'load', load: lastLoad, downloads: all })
    useSatelliteStore.setState({
      fetchedAt: Object.fromEntries(all.map((one) => [one.group, one.fetchedAt])),
      isUnavailable: hasWorkerFailed || downloads.size === 0,
    })
  }

  function removeCatalogue() {
    useSatelliteStore.setState({ catalogueRetryAt: null })
    if (downloads.delete('active')) loadAll()
    void source.release('active')
  }

  async function update() {
    if (!canAsk()) return
    // Each shows as soon as it comes.
    await Promise.all(DEFAULT_GROUPS.map(updateGroup))
    if (isStopped) return
    if (downloads.size === 0) useSatelliteStore.setState({ isUnavailable: true })
    // It is a hundred times larger, so it waits until the others are in.
    if (useSatelliteStore.getState().wantsCatalogue && canAsk()) await updateGroup('active')
  }
  const check = () => void update()

  check()
  const timer = setInterval(check, CHECK_EVERY_MS)
  const stopWatching = useObserverStore.subscribe(({ place }, before) => {
    if (place && !before.place) check()
  })
  const stopSwitch = useSatelliteStore.subscribe(({ wantsCatalogue }, before) => {
    if (wantsCatalogue === before.wantsCatalogue) return
    if (!wantsCatalogue) removeCatalogue()
    else if (canAsk()) void updateGroup('active')
  })
  document.addEventListener('visibilitychange', check)
  window.addEventListener('pageshow', check)
  return () => {
    isStopped = true
    clearInterval(timer)
    stopWatching()
    stopSwitch()
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('pageshow', check)
    worker.terminate()
    if (fleet === ownFleet) fleet = null
    if (trailTracker === ownTrailTracker) trailTracker = null
    if (passPredictor === ownPredictor) passPredictor = null
    useSatelliteStore.setState(NOTHING_YET)
  }
}
