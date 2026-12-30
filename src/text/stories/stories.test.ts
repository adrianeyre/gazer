import { describe, expect, test } from 'vitest'
import { readCities } from '../../data/cities/cities.ts'
import CITY_LIST from '../../data/cities/cities.txt?raw'
import FACTS from '../../data/landmarks/facts.json'
import { CONTINENTS, continentOf, findLandmark, LANDS } from '../../data/landmarks/landmarks.ts'
import { cityLandmark, readCityId } from '../../store/city-store.ts'
import type { Words } from '../learn/article.ts'
import type { Story } from './story.ts'

const FILES = import.meta.glob<Record<string, Story>>('./*.json', {
  import: 'default',
  eager: true,
})

const STORIES = Object.entries(FILES).flatMap(([file, stories]) =>
  Object.entries(stories).map(([id, story]) => ({ file, id, story })),
)

const versionsOf = (words: Words) =>
  typeof words === 'string' ? [words] : [words.metric, words.imperial]
const countWords = (words: string) => words.split(/\s+/).length
const countSentences = (words: string) => words.match(/[.!?](?=\s|$)/g)?.length ?? 0

const isCity = (id: string) => readCityId(id) !== null
/** By identity. */
const CITIES = new Map(readCities(CITY_LIST).map(({ city }) => [cityLandmark(city), city]))
/** How a story starts and ends. It may be with a number or a quotation. */
const WHOLE = /^[“‘\p{Lu}\d].*[.!?]”?$/u

const FACTS_BY_LAND = new Map<
  string,
  { areaKm2: number; capitals?: { name: string; geonameId?: number }[] }
>(Object.entries(FACTS.lands))
/** The identities of the Capitals that the lands have. Those with no number have no card. */
const capitalsOf = (lands: readonly { id: string }[]) =>
  lands
    .flatMap(({ id }) => FACTS_BY_LAND.get(id)?.capitals ?? [])
    .flatMap(({ geonameId }) => (geonameId === undefined ? [] : [`city:${geonameId}`]))

describe.each(CONTINENTS)('$name', ({ id: continent }) => {
  const ids = new Set(Object.keys(FILES[`./${continent}.json`] ?? {}))
  const lands = LANDS.filter((land) => land.continent === continent)

  test('the continent and every Country and Territory in it have a story', () => {
    const wanted = [continent, ...lands.map(({ id }) => id)]
    expect(wanted.filter((id) => !ids.has(id))).toEqual([])
  })

  test('every Capital has a story', () => {
    expect(capitalsOf(lands).filter((id) => !ids.has(id))).toEqual([])
  })
})

test('every Capital in the list of Cities has a story', () => {
  const ids = new Set(STORIES.map(({ id }) => id))
  const without = [...CITIES.values()].filter((one) => one.isCapital && !ids.has(cityLandmark(one)))
  expect(without.map(({ name }) => name)).toEqual([])
})

test('about 100 Cities that are not Capitals have a story, from many lands', () => {
  const others = STORIES.flatMap(({ id }) => CITIES.get(id) ?? []).filter((one) => !one.isCapital)
  expect(others.length).toBeGreaterThanOrEqual(100)
  expect(new Set(others.map(({ land }) => land)).size).toBeGreaterThan(30)
})

test('every City with a story is in the list, and its story in the file of its continent', () => {
  const wrong = STORIES.filter(({ id, file }) => {
    if (!isCity(id)) return false
    const land = CITIES.get(id)?.land
    return !land || file !== `./${continentOf(land)}.json`
  })
  expect(wrong.map(({ id }) => id)).toEqual([])
})

test('no two Landmarks have the same story', () => {
  expect(new Set(STORIES.map(({ id }) => id)).size).toBe(STORIES.length)
  const words = STORIES.map(({ story }) => versionsOf(story.standard)[0])
  expect(new Set(words).size).toBe(STORIES.length)
})

test.each(STORIES.filter(({ id }) => !isCity(id)))(
  '$id is a Landmark, in the file of its continent',
  ({ file, id }) => {
    expect(findLandmark(id)).not.toBeNull()
    expect(file).toBe(`./${continentOf(id)}.json`)
  },
)

test.each(STORIES)('the story of $id has both wordings, at the right length', ({ story }) => {
  for (const words of versionsOf(story.standard)) {
    expect(words).toMatch(WHOLE)
    expect(countWords(words)).toBeGreaterThanOrEqual(60)
    expect(countWords(words)).toBeLessThanOrEqual(120)
  }
  for (const words of versionsOf(story.kid)) {
    expect(words).toMatch(WHOLE)
    expect(countSentences(words)).toBeGreaterThanOrEqual(2)
    expect(countSentences(words)).toBeLessThanOrEqual(3)
    expect(countWords(words)).toBeLessThanOrEqual(60)
  }
})

test.each(STORIES)(
  'the story of $id has sources, and its numbers follow the units',
  ({ story }) => {
    expect(story.sources.length).toBeGreaterThan(0)
    for (const { name, url } of story.sources) {
      expect(name).not.toBe('')
      expect(url).toMatch(/^https:\/\//)
    }
    const same = [story.standard, story.kid].filter((words) => typeof words === 'string')
    // So that a line never breaks between a number and its unit.
    const all = [story.standard, story.kid].flatMap(versionsOf)
    expect(all.filter((words) => /\d (km|°)/.test(words))).toEqual([])
    expect(same.filter((words) => /°|\d\s(km|m|metres|miles|feet|ft)\b/.test(words))).toEqual([])
  },
)
