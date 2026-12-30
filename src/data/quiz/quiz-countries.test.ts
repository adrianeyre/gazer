import { describe, expect, test } from 'vitest'
import { createRandom } from '../../astro/random.fixture.ts'
import type { LandmarkFacts } from '../landmarks/facts.ts'
import raw from '../landmarks/facts.json?raw'
import { makeLandMap } from '../landmarks/land-map.ts'
import { COUNTRIES, LANDS } from '../landmarks/landmarks.ts'
import SHAPES from '../landmarks/shapes.bin?inline'
import { unpackShapes } from '../landmarks/shape-format.ts'
import { countriesIn, makeRound, QUIZ_AREAS, QUIZ_KINDS, safeNeighbours } from './quiz.ts'
import { makeQuizCountries } from './quiz-countries.ts'

const shapes = Uint8Array.from(atob(SHAPES.slice(SHAPES.indexOf(',') + 1)), (one) =>
  one.charCodeAt(0),
)
const facts: LandmarkFacts = JSON.parse(raw)
const countries = makeQuizCountries(facts, makeLandMap(unpackShapes(shapes.buffer)))
const find = (id: string) => countries.find((one) => one.id === id)

test('every Country is in the quiz, and no Territory', () => {
  expect(countries.map(({ id }) => id)).toEqual(COUNTRIES.map(({ id }) => id))
  const territories = new Set(LANDS.flatMap(({ kind, id }) => (kind === 'country' ? [] : [id])))
  expect(countries.filter(({ id }) => territories.has(id))).toEqual([])
  for (const { latitude, longitude, areaKm2 } of countries) {
    expect(Number.isFinite(latitude + longitude) && areaKm2 > 0).toBe(true)
  }
})

test('only the two Countries whose Capital is disputed have none', () => {
  expect(countries.filter(({ capitals }) => capitals.length === 0).map(({ id }) => id)).toEqual([
    'IL',
    'PS',
  ])
  expect(find('ZA')?.capitals).toEqual(['Pretoria', 'Cape Town', 'Bloemfontein'])
  expect(find('BO')?.capitals).toEqual(['Sucre', 'La Paz'])
})

describe.each(QUIZ_AREAS)('%s', (area) => {
  test.each(QUIZ_KINDS)('has enough for a round of %s', (kind) => {
    const chance = createRandom()
    for (let time = 0; time < 30; time += 1) {
      const questions = makeRound(kind, area, countries, chance)
      expect(new Set(questions.map(({ country }) => country.id)).size).toBe(10)
      for (const { country, options } of questions) {
        expect(options).toHaveLength(kind === 'find' ? 0 : 4)
        const labels = options.map(({ label }) => label)
        expect(new Set(labels).size).toBe(labels.length)
        const right = labels.filter((label) =>
          kind === 'name' ? label === country.name : country.capitals.includes(label),
        )
        expect(right).toHaveLength(kind === 'find' ? 0 : 1)
      }
    }
  })

  test('has wrong answers from the same continent only', () => {
    const near = new Set(countriesIn(area, countries).map(({ id }) => id))
    for (const { options } of makeRound('capitals', area, countries, createRandom())) {
      expect(options.filter(({ id }) => !near.has(id))).toEqual([])
    }
  })
})

test('no description gives a name away', () => {
  for (const country of countries) {
    const words = country.name.toLowerCase().split(/[^\p{L}]+/u)
    const telling = words.filter(
      (word) => word.length > 5 && !/^(republic|islands|united|central)$/.test(word),
    )
    const said = safeNeighbours(country).join(' ').toLowerCase()
    expect(telling.filter((word) => said.includes(word))).toEqual([])
  }
  const niger = find('NE')
  expect(niger && safeNeighbours(niger)).not.toContain('Nigeria')
})
