import { expect, test } from 'vitest'
import { LANDS } from '../src/data/landmarks/landmarks.ts'
import { CONTINENTS_BY_HAND, LANDS_BY_HAND, NEIGHBOURS_BY_HAND } from './facts-by-hand.ts'
import {
  correct,
  differentZones,
  nameCurrency,
  pairNeighbours,
  pickFacts,
  type Row,
  type Statements,
} from './facts.ts'

const row = (value: string, others: Partial<Row> = {}): Row => ({
  land: 'XX',
  rank: 'NormalRank',
  value,
  ...others,
})
const statements = (some: Partial<Statements>): Statements => ({
  population: [],
  area: [],
  capital: [],
  language: [],
  currency: [],
  highest: [],
  ...some,
})

const pickPopulation = (population: Row[]) => pickFacts(statements({ population })).population
const pickArea = (area: Row[]) => pickFacts(statements({ area })).areaKm2
const pickCurrencies = (currency: Row[]) => pickFacts(statements({ currency })).currencies
const pickHighest = (highest: Row[]) => pickFacts(statements({ highest })).highest

test('the newest count of people is used, or the one that Wikidata prefers', () => {
  const older = row('100', { time: '2021-01-01T00:00:00Z' })
  const newer = row('110', { time: '2024-01-01T00:00:00Z' })
  expect(pickPopulation([older, newer])).toEqual({ count: 110, year: 2024 })
  expect(pickPopulation([{ ...older, rank: 'PreferredRank' }, newer])).toEqual({
    count: 100,
    year: 2021,
  })
})

test('a count of people that is old or has no date is left for a correction by hand', () => {
  expect(pickPopulation([row('100', { time: '2012-01-01T00:00:00Z' })])).toBeUndefined()
  expect(pickPopulation([row('100')])).toBeUndefined()
})

test('an area is in square kilometres, and is left out if there is more than one', () => {
  expect(pickArea([row('440000000')])).toBe(440)
  expect(pickArea([row('440000000'), row('7000000', { part: 'water' })])).toBe(440)
  expect(pickArea([row('440000000'), row('450000000')])).toBeUndefined()
})

test('Capitals of the past are left out, and none is there twice', () => {
  const capital = [
    row('Q1', { label: 'Old Town', end: '1990-01-01T00:00:00Z' }),
    row('Q2', { label: 'New Town', more: '42' }),
    row('Q2', { label: 'New Town', more: '42' }),
  ]
  expect(pickFacts(statements({ capital })).capitals).toEqual([{ name: 'New Town', geonameId: 42 }])
})

test('languages have plain names in order', () => {
  const language = [row('Q1', { label: 'Modern Greek' }), row('Q2', { label: 'English' })]
  expect(pickFacts(statements({ language })).languages).toEqual(['English', 'Greek'])
})

test('a currency gets its English name, and one with no code is left for a correction', () => {
  expect(nameCurrency('ZAR')).toBe('South African rand')
  expect(nameCurrency('UZS')).toBe('Uzbek som')
  expect(pickCurrencies([row('Q1', { more: 'EUR' })])).toEqual(['euro'])
  expect(pickCurrencies([row('Q1', { more: 'EUR' }), row('Q2')])).toBeUndefined()
})

test('a highest point needs a height, and only one', () => {
  const peak = row('Q1', { label: 'Peak', more: '99.6' })
  expect(pickHighest([peak])).toEqual({ name: 'Peak', heightM: 100 })
  expect(pickHighest([peak, { ...peak, more: '101' }])).toBeUndefined()
  expect(pickHighest([row('Q1', { label: 'Peak' })])).toBeUndefined()
})

test('a correction by hand wins, and can say that a land lacks something', () => {
  const source = { name: 'A book', url: 'https://example.org' }
  expect(
    correct(
      { areaKm2: 1, languages: ['French'], currencies: ['euro'] },
      { areaKm2: { value: 2, source }, languages: { value: null, source } },
    ),
  ).toEqual({ areaKm2: 2, currencies: ['euro'] })
})

test('neighbours are paired both ways', () => {
  const neighbours = pairNeighbours([
    ['A', 'B'],
    ['C', 'A'],
    ['B', 'A'],
    ['C', 'C'],
  ])
  expect(Object.fromEntries(neighbours)).toEqual({
    A: new Set(['B', 'C']),
    B: new Set(['A']),
    C: new Set(['A']),
  })
})

test('one time zone is kept for each different time, the Capital’s first', () => {
  const zones = ['Europe/Berlin', 'Europe/London', 'Europe/Paris', 'Europe/Dublin']
  expect(differentZones(zones, undefined, 2026)).toEqual(['Europe/Berlin', 'Europe/London'])
  expect(differentZones(zones, 'Europe/Paris', 2026)).toEqual(['Europe/Paris', 'Europe/London'])
  // The same time in January, and not in July.
  expect(differentZones(['Europe/Paris', 'Africa/Lagos'], undefined, 2026)).toHaveLength(2)
})

test('everything put right by hand is about a land on the list and says where it is from', () => {
  const ids = LANDS.map(({ id }) => id)
  expect(Object.keys(LANDS_BY_HAND).filter((id) => !ids.includes(id))).toEqual([])
  const lands = [...Object.values(LANDS_BY_HAND), ...Object.values(CONTINENTS_BY_HAND)]
  const all = [...lands.flatMap((facts) => Object.values(facts)), ...NEIGHBOURS_BY_HAND]
  expect(all.length).toBeGreaterThan(200)
  for (const { source } of all) {
    expect(source.name).not.toBe('')
    expect(source.url).toMatch(/^https:/)
  }
})
