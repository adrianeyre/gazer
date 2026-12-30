import {
  createMemory,
  isDue,
  isRequestLog,
  logFailure,
  logSuccess,
  oneAtATime,
  type RequestLog,
} from '../request-log.ts'
import { SourceError } from '../source.ts'
import type { Store } from '../store.ts'
import { fetchGroup, KEEP_MS, type SatelliteGroup } from './celestrak.ts'
import {
  fetchPublishedCopy,
  isDefaultGroup,
  isDownload,
  type DefaultGroup,
  type Download,
} from './published-copy.ts'

const MINUTE_MS = 60_000

/** CelesTrak blocks addresses that ignore errors, so never retry sooner than 15 minutes. */
const BACK_OFF = { firstMs: 15 * MINUTE_MS, longestMs: KEEP_MS }

interface GroupState extends RequestLog {
  /** The last good download, kept even when a later one fails. */
  download: Download | null
}

export type OrbitalDataResult =
  /**
   * `lastError` is not null if CelesTrak has failed since this download, or if this is the copy
   * published with the site.
   */
  | ({ status: 'ok'; lastError: string | null } & Download)
  | { status: 'unavailable'; retryAt: number; lastError: string | null }

/**
 * Gets each group from CelesTrak at most once every 2 hours, and keeps it on the device. If CelesTrak
 * fails, it gives the last download, or else the copy published with the site.
 */
export function createOrbitalDataSource(store: Store) {
  const memories = {
    stations: remember(store, 'stations'),
    visual: remember(store, 'visual'),
    active: remember(store, 'active'),
  }

  // Calls at the same moment share one update.
  const underway = new Map<SatelliteGroup, Promise<OrbitalDataResult>>()

  // A published copy never changes while the page is open.
  const copies = new Map<DefaultGroup, Download>()

  function getGroup(group: SatelliteGroup): Promise<OrbitalDataResult> {
    let update = underway.get(group)
    if (!update) {
      update = oneAtATime(`orbital-data:${group}`, () => updateGroup(group)).finally(() =>
        underway.delete(group),
      )
      underway.set(group, update)
    }
    return update
  }

  async function updateGroup(group: SatelliteGroup): Promise<OrbitalDataResult> {
    const memory = memories[group]
    const known = await memory.load()
    if (known && !isDue(known)) return toResult(group, known)
    const state = await askCelesTrak(group, known)
    await memory.save(state)
    return toResult(group, state)
  }

  async function toResult(group: SatelliteGroup, state: GroupState): Promise<OrbitalDataResult> {
    const { nextRequestAt, lastError } = state
    const download = state.download ?? (isDefaultGroup(group) ? await findCopy(group) : null)
    return download
      ? { status: 'ok', lastError, ...download }
      : { status: 'unavailable', retryAt: nextRequestAt, lastError }
  }

  async function findCopy(group: DefaultGroup): Promise<Download | null> {
    try {
      const copy = copies.get(group) ?? (await fetchPublishedCopy(group))
      copies.set(group, copy)
      return copy
    } catch (error) {
      if (!(error instanceof SourceError)) throw error
      return null
    }
  }

  return {
    getGroup,
    /** Forgets a group that is no longer needed. The device keeps its copy, and when it is next due. */
    release: (group: SatelliteGroup) => memories[group].release(),
  }
}

function remember(store: Store, group: SatelliteGroup) {
  return createMemory(store, `orbital-data:${group}`, isGroupState)
}

async function askCelesTrak(
  group: SatelliteGroup,
  known: GroupState | undefined,
): Promise<GroupState> {
  try {
    const csv = await fetchGroup(group)
    return { ...logSuccess(KEEP_MS), download: { csv, fetchedAt: Date.now() } }
  } catch (error) {
    if (!(error instanceof SourceError)) throw error
    return { ...logFailure(known, error, BACK_OFF), download: known?.download ?? null }
  }
}

function isGroupState(value: unknown): value is GroupState {
  if (!isRequestLog(value) || !('download' in value)) return false
  const { download } = value
  return download === null || isDownload(download)
}
