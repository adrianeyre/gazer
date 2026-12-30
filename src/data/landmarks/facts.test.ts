import { expect, test } from 'vitest'
import type { LandmarkFacts } from './facts'
import raw from './facts.json?raw'
import { flagOf } from './flags'
import { CONTINENTS, COUNTRIES, findLandmark, LANDS } from './landmarks'

const FACTS: LandmarkFacts = JSON.parse(raw)
const factsOf = (id: string) => FACTS.lands[id]!
const lands = Object.entries(FACTS.lands)
const describeCapitals = (id: string) =>
  factsOf(id).capitals?.map(({ name, role }) => `${name}: ${role}`)

const NOBODY_LIVES_THERE = ['GS', 'HM', 'IO', 'TF']
const WITHOUT_A_CAPITAL = ['HK', 'HM', 'IO', 'MO', 'TK']

test('there are facts for every land and continent, and for nothing else', () => {
  expect(Object.keys(FACTS.lands).toSorted()).toEqual(LANDS.map(({ id }) => id).toSorted())
  expect(Object.keys(FACTS.continents).toSorted()).toEqual(
    CONTINENTS.map(({ id }) => id).toSorted(),
  )
})

test.each(COUNTRIES)('$name has every fact that its card needs', ({ id }) => {
  const facts = factsOf(id)
  expect(facts.capitals?.length).toBeGreaterThan(0)
  expect(facts.population?.count).toBeGreaterThan(0)
  expect(facts.population?.year).toBeGreaterThanOrEqual(2020)
  expect(facts.areaKm2).toBeGreaterThan(0)
  expect(facts.languages?.length).toBeGreaterThan(0)
  expect(facts.currencies?.length).toBeGreaterThan(0)
  expect(facts.timeZones.length).toBeGreaterThan(0)
  expect(facts.highest?.heightM).toBeGreaterThan(0)
  expect(facts.neighbours).toBeInstanceOf(Array)
  expect(flagOf(id)).toMatch(/svg/)
})

test('a Territory lacks only what it does not have', () => {
  const territories = LANDS.filter(({ kind }) => kind === 'territory').map(({ id }) => id)
  const without = (has: (id: string) => unknown) => territories.filter((id) => !has(id)).toSorted()
  expect(without((id) => factsOf(id).population)).toEqual(NOBODY_LIVES_THERE)
  expect(without((id) => factsOf(id).capitals)).toEqual(WITHOUT_A_CAPITAL)
  expect(without((id) => factsOf(id).languages)).toEqual(['HM'])
  expect(without((id) => factsOf(id).currencies)).toEqual(['HM'])
  expect(without((id) => factsOf(id).timeZones[0])).toEqual(['HM'])
  expect(without((id) => factsOf(id).highest)).toEqual([])
})

test('neighbours agree both ways, and are lands', () => {
  for (const [id, { neighbours }] of lands)
    for (const neighbour of neighbours) {
      expect(findLandmark(neighbour)?.kind).not.toBe('continent')
      expect(factsOf(neighbour).neighbours).toContain(id)
      expect(neighbour).not.toBe(id)
    }
})

test.each([
  ['FR', ['AD', 'BE', 'CH', 'DE', 'ES', 'IT', 'LU', 'MC']],
  ['ZA', ['BW', 'LS', 'MZ', 'NA', 'SZ', 'ZW']],
  ['LS', ['ZA']],
  ['ES', ['AD', 'FR', 'MA', 'PT']],
  ['ZM', ['AO', 'BW', 'CD', 'MW', 'MZ', 'NA', 'TZ', 'ZW']],
  ['CA', ['GL', 'US']],
  ['JP', []],
  ['NZ', []],
])('%s has the right neighbours', (id, neighbours) => {
  expect(factsOf(id).neighbours).toEqual(neighbours)
})

test('every number is in a sensible range', () => {
  for (const [, { areaKm2, highest, neighbours }] of lands) {
    expect(areaKm2).toBeGreaterThan(0)
    expect(areaKm2).toBeLessThan(17_100_000)
    expect(highest!.heightM).toBeGreaterThan(0)
    expect(highest!.heightM).toBeLessThanOrEqual(8849)
    expect(neighbours.length).toBeLessThan(17)
  }
  for (const [, { areaKm2, population }] of lands.filter(([, facts]) => facts.population)) {
    expect(population!.count).toBeLessThan(1_500_000_000)
    expect(population!.year).toBeLessThanOrEqual(2026)
    // None is more crowded than Macao, and none emptier than Greenland.
    expect(population!.count / areaKm2).toBeLessThan(23_000)
    expect(population!.count / areaKm2).toBeGreaterThan(0.02)
  }
})

test.each(CONTINENTS.filter(({ id }) => id !== 'antarctica'))(
  'the people of the lands of $name add up to about what its card says',
  ({ id }) => {
    const mine = LANDS.filter(({ continent }) => continent === id).map((land) => factsOf(land.id))
    const people = mine.reduce((sum, land) => sum + (land.population?.count ?? 0), 0)
    const { areaKm2, longestRiver, population } = FACTS.continents[id]
    expect(people / population!.count).toBeGreaterThan(0.94)
    expect(people / population!.count).toBeLessThan(1.06)
    expect(areaKm2).toBeGreaterThan(8_000_000)
    expect(longestRiver!.lengthKm).toBeGreaterThan(2000)
  },
)

test('Antarctica has no lands, people or rivers to speak of', () => {
  expect(LANDS.filter(({ continent }) => continent === 'antarctica')).toEqual([])
  expect(Object.keys(FACTS.continents.antarctica).toSorted()).toEqual(['areaKm2', 'highest'])
})

test('a Country with several Capitals lists each and says what it is for', () => {
  expect(describeCapitals('ZA')).toEqual([
    'Pretoria: government',
    'Cape Town: parliament',
    'Bloemfontein: courts',
  ])
  expect(describeCapitals('BO')).toEqual(['Sucre: official', 'La Paz: government'])
  const several = lands.flatMap(([, { capitals = [] }]) => (capitals.length > 1 ? capitals : []))
  expect(several.filter(({ role }) => role === undefined)).toEqual([])
})

test('every Capital of a Country has its number in GeoNames', () => {
  for (const { id } of COUNTRIES)
    for (const { geonameId } of factsOf(id).capitals!) expect(geonameId).toBeTypeOf('number')
})

test('time zones are ones that a browser knows, with the Capital’s first', () => {
  for (const [, { timeZones }] of lands)
    for (const timeZone of timeZones)
      expect(() => new Intl.DateTimeFormat('en-GB', { timeZone })).not.toThrow()
  expect(factsOf('US').timeZones[0]).toBe('America/New_York')
  expect(factsOf('CN').timeZones).toEqual(['Asia/Shanghai'])
})

test('a disputed Territory has no flag, and neither has one that uses its Country’s', () => {
  const disputed = LANDS.filter((land) => land.kind === 'territory' && land.of === null)
  expect(disputed.filter(({ id }) => flagOf(id) !== null)).toEqual([])
  expect(flagOf('GF')).toBeNull()
  expect(flagOf('GL')).toMatch(/flag-gl/)
})
