import { describe, expect, test } from 'vitest'
import { NAMED_STARS, STARS } from '../../data/catalogs/stars.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { isShared, readShared, writeShared, type SharedView } from './share-link.ts'

const TIME = new Date('2027-08-02T10:07:00Z')
const JUPITER: SkyObject = { kind: 'body', name: 'Jupiter' }

const OBJECTS: readonly SkyObject[] = [
  JUPITER,
  { kind: 'body', name: 'Sun' },
  { kind: 'earth' },
  { kind: 'star', star: 0 },
  { kind: 'constellation', id: 'Ori' },
  { kind: 'satellite', catalogueNumber: 25_544 },
]

describe('a link gives back what went into it', () => {
  test.each(OBJECTS)('with %j', (object) => {
    const shared: SharedView = { view: 'sky', time: TIME, object }
    expect(readShared(`#${writeShared(shared)}`)).toEqual(shared)
  })

  test.each(['sky', 'globe', 'solar', 'detail'] as const)('in the %s view', (view) => {
    const shared: SharedView = { view, time: TIME, object: JUPITER }
    expect(readShared(writeShared(shared))).toEqual(shared)
  })

  test.each(['africa', 'FR', 'GL', 'northern-cyprus', 'city:2643743'])(
    'with the Landmark %s, on the globe',
    (landmark) => {
      const shared: SharedView = { view: 'globe', time: TIME, object: null, landmark }
      expect(readShared(writeShared(shared))).toEqual(shared)
      expect(readShared(writeShared({ ...shared, time: null }))?.time).toBeNull()
    },
  )

  test('for a plane, but for its name, which may have changed', () => {
    const object: SkyObject = { kind: 'aircraft', id: 'abc123', name: 'BAW123' }
    const link = writeShared({ view: 'sky', time: null, object })
    expect(link).not.toContain('BAW')
    expect(readShared(link)?.object).toMatchObject({ kind: 'aircraft', id: 'abc123' })
  })

  test('with nothing picked out, at an early time', () => {
    const shared: SharedView = {
      view: 'globe',
      time: new Date('1912-04-15T02:20:00Z'),
      object: null,
    }
    expect(readShared(writeShared(shared))).toEqual(shared)
  })

  test('as Live, and not as a time', () => {
    const link = writeShared({ view: 'sky', time: null, object: null })
    expect(link).toContain('time=live')
    expect(readShared(link)?.time).toBeNull()
  })
})

test('a link holds these things and nothing else', () => {
  expect(writeShared({ view: 'sky', time: TIME, object: JUPITER })).toBe(
    'v=1&view=sky&time=1817201220&object=body:Jupiter',
  )
  expect(writeShared({ view: 'globe', time: null, object: null, landmark: 'city:2643743' })).toBe(
    'v=1&view=globe&time=live&landmark=city:2643743',
  )
})

test('a Landmark is on the globe, whichever view its card is open in', () => {
  expect(writeShared({ view: 'sky', time: null, object: null, landmark: 'FR' })).toBe(
    'v=1&view=globe&time=live&landmark=FR',
  )
})

test('links from before Landmarks still mean what they did', () => {
  expect(readShared('#v=1&view=globe&time=1817201220&object=satellite:25544')).toEqual({
    view: 'globe',
    time: TIME,
    object: { kind: 'satellite', catalogueNumber: 25_544 },
  })
  expect(readShared('#v=1&view=solar&time=live')).toEqual({
    view: 'solar',
    time: null,
    object: null,
  })
})

test.each([
  '',
  'v=1',
  'v=2&view=sky&time=live',
  'v=1&view=cellar&time=live',
  'v=1&view=sky',
  'v=1&view=sky&time=yesterday',
  'v=1&view=sky&time=1e9',
  // Beyond what Gazer can show.
  'v=1&view=sky&time=99999999999',
  'v=1&view=sky&time=-99999999999',
  'v=1&view=sky&time=live&object=',
  'v=1&view=sky&time=live&object=body:Pluto',
  'v=1&view=sky&time=live&object=star:999999',
  'v=1&view=sky&time=live&object=star:-1',
  'v=1&view=sky&time=live&object=satellite:ISS',
  'v=1&view=sky&time=live&object=aircraft:<script>',
  'v=1&view=sky&time=live&object=constellation:Zzz',
  'v=1&view=globe&time=live&landmark=',
  'v=1&view=globe&time=live&landmark=atlantis',
  'v=1&view=globe&time=live&landmark=fr',
  'v=1&view=globe&time=live&landmark=city:',
  'v=1&view=globe&time=live&landmark=city:London',
  'v=1&view=globe&time=live&landmark=city:-1',
  'v=1&view=globe&time=live&landmark=city:0',
  // It is only on the globe, and only one thing can be picked out.
  'v=1&view=sky&time=live&landmark=FR',
  'v=1&view=globe&time=live&landmark=FR&object=body:Jupiter',
  // There is nothing to fly to.
  'v=1&view=detail&time=live',
  'v=1&view=detail&time=live&object=star:0',
])('a damaged link is refused: %j', (link) => {
  expect(readShared(link)).toBeNull()
})

test('other things after the # are left alone', () => {
  expect(isShared('')).toBe(false)
  expect(isShared('#top')).toBe(false)
  expect(isShared('#v=1&view=sky')).toBe(true)
  expect(isShared('#view=sky&v=0')).toBe(true)
})

test('a link to a star goes by its place in the list', () => {
  // If this fails, the list has changed, and older links now mean other stars. Raise `VERSION`.
  expect(STARS).toHaveLength(8879)
  expect(
    [0, 50, 99].map((index) => NAMED_STARS[index]).map((star) => [star?.name, star?.index]),
  ).toEqual([
    ['Sirius', 0],
    ['Diphda', 51],
    ['Mahasim', 106],
  ])
})
