import { describe, expect, test } from 'vitest'
import { distanceKm } from '../../astro/great-circle.ts'
import { createRandom } from '../../astro/random.fixture.ts'
import { SOME_COUNTRIES } from './countries.fixture.ts'
import {
  countriesIn,
  LEAST_AWAY_KM,
  makeOptions,
  makeRound,
  safeNeighbours,
  startOver,
  type QuizCountry,
} from './quiz.ts'

function find(id: string): QuizCountry {
  const country = SOME_COUNTRIES.find((one) => one.id === id)
  if (!country) throw new Error(`No ${id}`)
  return country
}
const continentOf = (id: string) => find(id).continent

const play = (seed: number) => makeRound('capitals', 'world', SOME_COUNTRIES, createRandom(seed))

describe('a round', () => {
  test('has 10 questions, and none is about the same Country as another', () => {
    const chance = createRandom()
    for (let round = 0; round < 50; round += 1) {
      const questions = makeRound('name', 'world', SOME_COUNTRIES, chance)
      expect(questions).toHaveLength(10)
      expect(new Set(questions.map(({ country }) => country.id)).size).toBe(10)
    }
  })

  test('is the same for the same chances, and not for others', () => {
    expect(play(5)).toEqual(play(5))
    expect(play(5)).not.toEqual(play(6))
  })

  test('keeps to its continent', () => {
    const questions = makeRound('find', 'south-america', SOME_COUNTRIES, createRandom())
    expect(new Set(questions.map(({ country }) => country.continent))).toEqual(
      new Set(['south-america']),
    )
    expect(questions.every(({ options }) => options.length === 0)).toBe(true)
  })
})

describe('the answers to choose from', () => {
  test.each(['name', 'capitals'] as const)(
    'are four different ones for %s, with one that is right',
    (kind) => {
      const chance = createRandom()
      for (const country of SOME_COUNTRIES) {
        const options = makeOptions(kind, country, SOME_COUNTRIES, chance)
        expect(options).toHaveLength(4)
        expect(new Set(options.map(({ label }) => label)).size).toBe(4)
        expect(options.filter(({ id }) => id === country.id)).toHaveLength(1)
      }
    },
  )

  test('come from the same continent while there are enough', () => {
    const chance = createRandom()
    const near = makeOptions('name', find('peru'), SOME_COUNTRIES, chance)
    expect(near.map(({ id }) => continentOf(id))).toEqual(Array(4).fill('south-america'))
    // Asia has only two here, so both are used before any other.
    const few = makeOptions('name', find('south-korea'), SOME_COUNTRIES, chance)
    expect(few.map(({ id }) => id)).toContain('north-korea')
    expect(few).toHaveLength(4)
  })

  test.each(['south-africa', 'bolivia'])(
    'have any one Capital of %s, and never two of them',
    (id) => {
      const country = find(id)
      const chance = createRandom()
      const seen = new Set<string>()
      for (let time = 0; time < 200; time += 1) {
        const labels = makeOptions('capitals', country, SOME_COUNTRIES, chance).map(
          ({ label }) => label,
        )
        const own = labels.filter((label) => country.capitals.includes(label))
        expect(own).toHaveLength(1)
        seen.add(own[0] ?? '')
      }
      expect(seen).toEqual(new Set(country.capitals))
    },
  )

  test('never have two Capitals of a Country that is a wrong answer either', () => {
    const chance = createRandom()
    for (let time = 0; time < 200; time += 1) {
      const labels = makeOptions('capitals', find('peru'), SOME_COUNTRIES, chance).map(
        ({ label }) => label,
      )
      expect(labels.filter((label) => ['Sucre', 'La Paz'].includes(label)).length).toBeLessThan(2)
    }
  })

  test('never have the same words twice, even if two Capitals share a name', () => {
    const twins = SOME_COUNTRIES.map((one) => ({
      ...one,
      capitals: one.continent === 'africa' ? ['Same'] : one.capitals,
    }))
    const kenya = twins.find(({ id }) => id === 'kenya')
    if (!kenya) throw new Error('No Kenya')
    const labels = makeOptions('capitals', kenya, twins, createRandom()).map(({ label }) => label)
    expect(new Set(labels).size).toBe(4)
  })
})

test('a Country whose Capital is disputed is not in “Capitals”, but is in the others', () => {
  const countries = SOME_COUNTRIES.map((one) =>
    one.id === 'kenya' ? { ...one, capitals: [] } : one,
  )
  const chance = createRandom()
  const seen = { name: new Set<string>(), capitals: new Set<string>() }
  for (let time = 0; time < 100; time += 1) {
    for (const kind of ['name', 'capitals'] as const) {
      for (const { country, options } of makeRound(kind, 'world', countries, chance)) {
        seen[kind].add(country.id)
        if (kind === 'capitals') for (const { id } of options) seen.capitals.add(id)
      }
    }
  }
  expect(seen.name).toContain('kenya')
  expect(seen.capitals).not.toContain('kenya')
})

test('a neighbour whose name gives the answer away is left out', () => {
  expect(safeNeighbours(find('north-korea'))).toEqual(['China', 'Russia'])
  expect(safeNeighbours(find('south-korea'))).toEqual([])
  const name = (own: string, neighbours: string[]) =>
    safeNeighbours({ ...find('peru'), name: own, neighbours })
  expect(name('Republic of the Congo', ['Democratic Republic of the Congo', 'Gabon'])).toEqual([
    'Gabon',
  ])
  expect(name('Guinea-Bissau', ['Guinea', 'Senegal'])).toEqual(['Senegal'])
  expect(name('Dominican Republic', ['Haiti'])).toEqual(['Haiti'])
})

describe('where the globe looks as "Find it" starts', () => {
  test.each(['world', 'south-america'] as const)('is never near the answer: %s', (area) => {
    const chance = createRandom()
    for (const country of countriesIn(area, SOME_COUNTRIES)) {
      for (let time = 0; time < 20; time += 1) {
        const at = startOver(country, area, SOME_COUNTRIES, chance)
        expect(distanceKm(at, country)).toBeGreaterThanOrEqual(LEAST_AWAY_KM)
      }
    }
  })

  test('still shows the continent', () => {
    const chance = createRandom()
    for (const country of countriesIn('south-america', SOME_COUNTRIES)) {
      const at = startOver(country, 'south-america', SOME_COUNTRIES, chance)
      expect(distanceKm(at, find('bolivia'))).toBeLessThan(6000)
    }
  })
})
