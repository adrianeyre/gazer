import type { SolarBody } from '../../astro/orbits.ts'
import { BADGE_IDS, earnsBadge, type BadgeId } from './badges.ts'

/** Something to put in the Spotted Log. None of these may say where the Observer is. */
export type Spotted =
  | {
      kind: 'aircraft'
      typeCode: string | null
      /** Its callsign, or else its registration, or else its 24-bit address. */
      callsign: string
      isHelicopter: boolean
    }
  | { kind: 'satellite'; catalogueNumber: number; name: string }
  | { kind: 'body'; name: SolarBody }
  | { kind: 'star'; name: string }
  | { kind: 'constellation'; id: string }

export interface LogEntry {
  what: Spotted
  /** How many times it has been spotted. */
  count: number
  /** When it was last spotted, in milliseconds. */
  lastAt: number
}

export interface SpottedLog {
  /** The latest first. */
  entries: readonly LogEntry[]
  /** When each Badge was earned. Deleting entries does not take one away. */
  badges: Readonly<Partial<Record<BadgeId, number>>>
}

export const EMPTY_LOG: SpottedLog = { entries: [], badges: {} }

/** Two spottings with the same key are of the same thing. Aircraft go by type and callsign. */
export function keyOfSpotted(what: Spotted): string {
  switch (what.kind) {
    case 'aircraft':
      return `aircraft:${what.typeCode ?? ''}:${what.callsign}`
    case 'satellite':
      return `satellite:${what.catalogueNumber}`
    case 'constellation':
      return `constellation:${what.id}`
    default:
      return `${what.kind}:${what.name}`
  }
}

/** Adds a spotting, or adds 1 to the count of one like it. Says which Badges it earns. */
export function addSpotting(
  { entries, badges }: SpottedLog,
  what: Spotted,
  now: number,
): { log: SpottedLog; entry: LogEntry; earned: BadgeId[] } {
  const key = keyOfSpotted(what)
  const before = entries.find((one) => keyOfSpotted(one.what) === key)
  const entry = { what, count: (before?.count ?? 0) + 1, lastAt: now }
  const after = [entry, ...entries.filter((one) => one !== before)]
  const earned = BADGE_IDS.filter((id) => badges[id] === undefined && earnsBadge(id, after))
  return {
    log: {
      entries: after,
      badges: { ...badges, ...Object.fromEntries(earned.map((id) => [id, now])) },
    },
    entry,
    earned,
  }
}

export const removeEntry = ({ entries, badges }: SpottedLog, key: string): SpottedLog => ({
  entries: entries.filter(({ what }) => keyOfSpotted(what) !== key),
  badges,
})

/** Reads a log that was kept as text. Any part of it that makes no sense is left out. */
export function readLog(text: string | null): SpottedLog {
  let kept: unknown = null
  try {
    kept = JSON.parse(text ?? 'null')
  } catch {
    // Not something this wrote.
  }
  if (!isRecord(kept)) return EMPTY_LOG
  const { entries, badges } = kept
  return {
    entries: Array.isArray(entries) ? entries.filter(isEntry) : [],
    badges: isRecord(badges)
      ? Object.fromEntries(
          BADGE_IDS.flatMap((id) => (typeof badges[id] === 'number' ? [[id, badges[id]]] : [])),
        )
      : {},
  }
}

const isRecord = (value: unknown): value is Partial<Record<string, unknown>> =>
  typeof value === 'object' && value !== null

function isEntry(value: unknown): value is LogEntry {
  if (!isRecord(value)) return false
  const { what, count, lastAt } = value
  return typeof count === 'number' && typeof lastAt === 'number' && isSpotted(what)
}

function isSpotted(what: unknown): what is Spotted {
  if (!isRecord(what)) return false
  switch (what.kind) {
    case 'aircraft':
      return (
        typeof what.callsign === 'string' &&
        (what.typeCode === null || typeof what.typeCode === 'string')
      )
    case 'satellite':
      return typeof what.catalogueNumber === 'number' && typeof what.name === 'string'
    case 'constellation':
      return typeof what.id === 'string'
    case 'body':
    case 'star':
      return typeof what.name === 'string'
    default:
      return false
  }
}
