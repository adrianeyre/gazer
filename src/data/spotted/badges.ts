import { ISS_CATALOGUE_NUMBER } from '../satellites/satellite.ts'
import type { LogEntry, Spotted } from './spotted-log.ts'

export const BADGE_IDS = [
  'first-plane',
  'ten-planes',
  'five-types',
  'helicopter',
  'iss',
  'moon',
  'planets',
  'constellations',
] as const
export type BadgeId = (typeof BADGE_IDS)[number]

const NAKED_EYE_PLANETS: readonly string[] = ['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']

interface Rule {
  target: number
  /** How many things in the log count towards it. */
  count: (spotted: readonly Spotted[]) => number
}

const countWhere = (test: (one: Spotted) => boolean) => (spotted: readonly Spotted[]) =>
  spotted.filter(test).length

const isAircraft = ({ kind }: Spotted) => kind === 'aircraft'

/** Each thing is in the log only once, so spotting it again does not count twice. */
const RULES: Record<BadgeId, Rule> = {
  'first-plane': { target: 1, count: countWhere(isAircraft) },
  'ten-planes': { target: 10, count: countWhere(isAircraft) },
  'five-types': {
    target: 5,
    count: (spotted) =>
      new Set(spotted.flatMap((one) => (one.kind === 'aircraft' ? (one.typeCode ?? []) : []))).size,
  },
  helicopter: {
    target: 1,
    count: countWhere((one) => one.kind === 'aircraft' && one.isHelicopter),
  },
  iss: {
    target: 1,
    count: countWhere(
      (one) => one.kind === 'satellite' && one.catalogueNumber === ISS_CATALOGUE_NUMBER,
    ),
  },
  moon: { target: 1, count: countWhere((one) => one.kind === 'body' && one.name === 'Moon') },
  planets: {
    target: NAKED_EYE_PLANETS.length,
    count: countWhere((one) => one.kind === 'body' && NAKED_EYE_PLANETS.includes(one.name)),
  },
  constellations: { target: 5, count: countWhere(({ kind }) => kind === 'constellation') },
}

const NEED_PLANES: readonly BadgeId[] = ['first-plane', 'ten-planes', 'five-types', 'helicopter']

/** The Badges that can be earned. Without planes, some cannot, but whoever has one keeps it. */
export const offeredBadges = (hasPlanes: boolean, earned: Partial<Record<BadgeId, number>>) =>
  BADGE_IDS.filter((id) => hasPlanes || !NEED_PLANES.includes(id) || earned[id] !== undefined)

/** How far a log has come towards a Badge. It never passes the target. */
export function findProgress(
  id: BadgeId,
  entries: readonly LogEntry[],
): { done: number; target: number } {
  const { target, count } = RULES[id]
  return { done: Math.min(target, count(entries.map(({ what }) => what))), target }
}

export function earnsBadge(id: BadgeId, entries: readonly LogEntry[]): boolean {
  const { done, target } = findProgress(id, entries)
  return done === target
}
