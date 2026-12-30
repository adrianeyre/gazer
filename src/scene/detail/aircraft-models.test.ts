import { expect, test } from 'vitest'
import { chooseAircraft } from './aircraft-models.ts'

const choose = (typeCode: string | null, category: string | null = null) =>
  chooseAircraft({ typeCode, category })

test.each([
  ['A388', 'a380'],
  ['B77W', 'b773'],
  ['b738', 'b738'],
  ['DH8D', 'q400'],
])('%s is a model of that very type', (code, model) => {
  expect(choose(code)).toEqual({ model, match: 'type' })
})

test.each([
  ['A20N', null, 'a320'],
  ['B38M', null, 'b738'],
  ['AT76', null, 'atr42'],
  ['SF34', null, 'atr42'],
  ['DG1T', null, 'ask21'],
  [null, 'A7', 'heli'],
] as const)('%s, %s is shown as one much like it', (code, category, model) => {
  expect(choose(code, category)).toEqual({ model, match: 'like' })
})

test('one that does not say its type is only a common plane', () => {
  expect(choose(null)).toEqual({ model: 'a320', match: 'unknown' })
})

test('every model is chosen by something, and every one that is chosen is there', () => {
  const files = Object.keys(
    import.meta.glob('../../data/detail/aircraft/*.glb', { query: '?url' }),
  ).map((path) => path.replace(/^.*\/|\.glb$/g, ''))
  const codes =
    'A318 A319 A320 A321 A332 A333 A343 A346 A359 A388 AS21 AT45 B736 B737 B738 B739 B744 B748 B752 B753 B762 B763 B764 B772 B773 B788 B789 B462 A3ST C550 CRJ7 CRJ9 BCS1 BCS3 E170 E190 EC35 P28A DH8D'
  const chosen = codes.split(' ').map((code) => choose(code).model)
  expect(chosen.toSorted()).toEqual(files.toSorted())
})
