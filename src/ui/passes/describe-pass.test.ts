import { expect, test } from 'vitest'
import {
  describePass,
  describePath,
  describePeak,
  describeSpan,
  describeTimes,
  describeWhen,
} from './describe-pass.ts'
import { makePass, makePassAt } from './pass.fixture.ts'

const LONDON = 'Europe/London'
const DAY = 86_400_000

test('says it as people would, without promising anything', () => {
  const now = Date.parse('2026-12-29T12:00:00Z')
  expect(describePass('ISS', makePass(), now, LONDON)).toBe(
    'ISS should be visible tonight at 18:42',
  )
  expect(describeTimes(makePass(), LONDON)).toBe('18:42 to 18:48 GMT')
  expect(describePeak(makePass(), LONDON)).toBe('Highest at 18:45, 62° up in the south-west')
  expect(describePath(makePass())).toBe('Goes from north-west to south-east')
  expect(describePath(makePass({ endsInShadow: true }))).toBe(
    'Goes from north-west to south-east, then fades into the Earth’s shadow',
  )
})

test.each([
  // It starts at each of these times, seen from the one before it.
  ['2026-12-29T12:00', '2026-12-29T16:40', 'this afternoon at 16:40'],
  ['2026-12-29T18:42', '2026-12-29T18:41', 'now, until 18:47'],
  ['2026-12-29T22:00', '2026-12-30T00:10', 'tonight at 00:10'],
  ['2026-12-30T00:05', '2026-12-30T00:10', 'tonight at 00:10'],
  ['2026-12-30T01:00', '2026-12-30T05:42', 'this morning at 05:42'],
  ['2026-12-29T22:00', '2026-12-30T05:42', 'tomorrow at 05:42'],
  ['2026-12-29T02:00', '2026-12-30T01:00', 'tomorrow at 01:00'],
  ['2026-12-29T12:00', '2026-12-31T00:10', 'on Thu 31 Dec at 00:10'],
  ['2026-12-29T12:00', '2027-01-02T18:42', 'on Sat 2 Jan at 18:42'],
])('at %s, a pass at %s is %s', (now, start, expected) => {
  expect(describeWhen(makePassAt(`${start}:00Z`), Date.parse(`${now}:00Z`), LONDON)).toBe(expected)
})

test('goes by the calendar of the place, not of the device', () => {
  const pass = makePassAt('2026-12-29T19:00:00Z')
  const now = Date.parse('2026-12-29T12:00:00Z')
  expect(describeWhen(pass, now, 'Asia/Tokyo')).toBe('tomorrow at 04:00')
  expect(describeTimes(pass, 'Asia/Tokyo')).toBe('04:00 to 04:06 GMT+9')
})

test('when the clocks change during a pass, both ends have their zone', () => {
  const pass = makePassAt('2026-10-25T00:57:00Z')
  expect(describeTimes(pass, LONDON)).toBe('01:57 BST to 01:03 GMT')
})

test('a pass of a few seconds still ends after it starts', () => {
  const { start } = makePass()
  const end = { ...start, time: start.time + 2000 }
  expect(describeTimes(makePass({ peak: end, end }), LONDON)).toBe('18:42 to 18:43 GMT')
})

test.each([
  [7 * DAY, 'the next 7 days'],
  [6.9 * DAY, 'the next 7 days'],
  [2.2 * DAY, 'the next 2 days'],
  [0.3 * DAY, 'the next day'],
])('%d ms is called %s', (ms, expected) => {
  expect(describeSpan(ms, 0)).toBe(expected)
})
