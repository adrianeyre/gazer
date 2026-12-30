import { describe, expect, test } from 'vitest'
import { BADGE_IDS, earnsBadge, findProgress, type BadgeId } from './badges.ts'
import {
  addSpotting,
  EMPTY_LOG,
  keyOfSpotted,
  readLog,
  removeEntry,
  type Spotted,
  type SpottedLog,
} from './spotted-log.ts'

const NOW = Date.parse('2026-12-29T18:00:00Z')

const plane = (
  callsign: string,
  typeCode: string | null = 'A320',
  isHelicopter = false,
): Spotted => ({
  kind: 'aircraft',
  callsign,
  typeCode,
  isHelicopter,
})
const constellation = (id: string): Spotted => ({ kind: 'constellation', id })
const MOON: Spotted = { kind: 'body', name: 'Moon' }
const ISS: Spotted = { kind: 'satellite', catalogueNumber: 25_544, name: 'ISS' }

const spotAll = (things: readonly Spotted[], from: SpottedLog = EMPTY_LOG) =>
  things.reduce((log, what, index) => addSpotting(log, what, NOW + index).log, from)

describe('the Spotted Log', () => {
  test('holds what was spotted and when, with the latest first', () => {
    const { entries } = spotAll([MOON, ISS])
    expect(entries).toEqual([
      { what: ISS, count: 1, lastAt: NOW + 1 },
      { what: MOON, count: 1, lastAt: NOW },
    ])
  })

  test('counts a repeat of an aircraft with the same type and callsign', () => {
    const log = spotAll([plane('BAW1'), MOON, plane('BAW1')])
    expect(log.entries).toHaveLength(2)
    expect(log.entries[0]).toEqual({ what: plane('BAW1'), count: 2, lastAt: NOW + 2 })
  })

  test('keeps aircraft with another type or callsign apart', () => {
    const { entries } = spotAll([plane('BAW1'), plane('BAW1', 'B789'), plane('BAW2')])
    expect(entries.map(({ count }) => count)).toEqual([1, 1, 1])
  })

  test('can have an entry deleted, which takes no Badge away', () => {
    const log = removeEntry(spotAll([MOON, ISS]), keyOfSpotted(MOON))
    expect(log.entries.map(({ what }) => what)).toEqual([ISS])
    expect(log.badges).toEqual({ moon: NOW, iss: NOW + 1 })
  })

  test('is the same once it has been saved and read', () => {
    const log = spotAll([MOON, ISS, plane('BAW1', null), constellation('Ori')])
    expect(readLog(JSON.stringify(log))).toEqual(log)
  })

  test.each([null, '', '{', '7', '[]', '{"entries":7,"badges":[]}'])('is empty from %j', (kept) => {
    expect(readLog(kept)).toEqual(EMPTY_LOG)
  })

  test('leaves out only the damaged parts', () => {
    const log = spotAll([MOON])
    const damaged = {
      entries: [{ what: { kind: 'aircraft' }, count: 1, lastAt: NOW }, null, ...log.entries],
      badges: { moon: NOW, iss: 'yes', other: NOW },
    }
    expect(readLog(JSON.stringify(damaged))).toEqual(log)
  })
})

/** For each Badge, enough to earn it. Without the last one, it is just short. */
const ENOUGH: Record<BadgeId, readonly Spotted[]> = {
  'first-plane': [plane('BAW1')],
  'ten-planes': Array.from({ length: 10 }, (_, index) => plane(`BAW${index}`)),
  'five-types': ['A320', 'B789', 'A388', 'B738', 'E190'].map((type) => plane('BAW1', type)),
  helicopter: [plane('HELI1', 'EC35', true)],
  iss: [ISS],
  moon: [MOON],
  planets: (['Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn'] as const).map((name) => ({
    kind: 'body',
    name,
  })),
  constellations: ['Ori', 'UMa', 'Cas', 'Leo', 'Cyg'].map(constellation),
}

describe.each(BADGE_IDS)('the Badge %s', (id) => {
  const enough = ENOUGH[id]
  const last = enough.at(-1)
  if (!last) throw new Error('Nothing to spot')
  const before = spotAll(enough.slice(0, -1))

  test('is not earned just below its target', () => {
    expect(earnsBadge(id, before.entries)).toBe(false)
    expect(before.badges).not.toHaveProperty(id)
    expect(findProgress(id, before.entries)).toEqual({
      done: enough.length - 1,
      target: enough.length,
    })
  })

  test('is earned straight after the spotting that reaches it, and only once', () => {
    const { log, earned } = addSpotting(before, last, NOW + 100)
    expect(earned).toContain(id)
    expect(log.badges[id]).toBe(NOW + 100)

    const again = addSpotting(log, last, NOW + 200)
    expect(again.earned).not.toContain(id)
    expect(again.log.badges[id]).toBe(NOW + 100)
    // Nor by starting over.
    const over = addSpotting(removeEntry(log, keyOfSpotted(last)), last, NOW + 300)
    expect(over.earned).not.toContain(id)
  })
})

const spotted = (things: readonly Spotted[]) => spotAll(things).entries

test('what does not count towards a Badge', () => {
  // The same plane ten times is one plane.
  const same = Array.from({ length: 10 }, () => plane('BAW1'))
  expect(findProgress('ten-planes', spotted(same)).done).toBe(1)
  // Nobody knows whether two planes of an unknown type are of different types.
  expect(findProgress('five-types', spotted([plane('A', null), plane('B', null)])).done).toBe(0)
  const others: Spotted[] = [
    { kind: 'body', name: 'Uranus' },
    { kind: 'body', name: 'Neptune' },
    { kind: 'body', name: 'Sun' },
    MOON,
  ]
  expect(findProgress('planets', spotted(others)).done).toBe(0)
  const satellite: Spotted = { kind: 'satellite', catalogueNumber: 48_274, name: 'Tiangong' }
  expect(findProgress('iss', spotted([satellite])).done).toBe(0)
  expect(findProgress('helicopter', spotted([plane('BAW1')])).done).toBe(0)
})
