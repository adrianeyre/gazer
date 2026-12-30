import { describe, expect, test } from 'vitest'
import CITIES from '../../data/cities/cities.txt?raw'
import { readCities } from '../../data/cities/cities.ts'
import { findLandmark } from '../../data/landmarks/landmarks.ts'
import { OTHER_NAMES } from '../../data/landmarks/other-names.ts'
import { LOW_ORBIT } from '../../data/satellites/sightings.fixture.ts'
import { findEverything } from './find-landmarks.ts'
import { listFindable } from './find-objects.ts'

const cities = readCities(CITIES)
const satellites = new Map(
  Array.from({ length: 30 }, (_, index) => {
    const catalogueNumber = 50_000 + index
    const name = `STARLINK-${index + 100}`
    return [
      catalogueNumber,
      { catalogueNumber, name, kind: 'starlink', isBright: false, fetchedAt: 0, path: LOW_ORBIT },
    ] as const
  }),
)
const sky = listFindable(satellites, new Map())
const search = (query: string, list: typeof cities | null = cities) =>
  findEverything(sky, list, query).map(({ name, kind }) => `${name}: ${kind}`)

test.each([
  ['africa', 'Africa: Continent'],
  ['france', 'France: Country in Europe'],
  ['greenland', 'Greenland: Territory in North America'],
  ['taiwan', 'Taiwan: Territory in Asia'],
  ['cote d ivoire', 'Côte d’Ivoire: Country in Africa'],
  ["côte d'ivoire", 'Côte d’Ivoire: Country in Africa'],
  ['ivory coast', 'Côte d’Ivoire (Ivory Coast): Country in Africa'],
  ['turkey', 'Türkiye (Turkey): Country in Asia'],
  ['turkiye', 'Türkiye: Country in Asia'],
  ['gambia', 'The Gambia: Country in Africa'],
  ['usa', 'United States (USA): Country in North America'],
  ['zurich', 'Zürich: City in Zurich, Switzerland'],
  ['cologne', 'Köln (Cologne): City in North Rhine-Westphalia, Germany'],
  ['hargeysa', 'Hargeysa: Capital City in Woqooyi Galbeed, Somaliland'],
])('%s finds %s first', (query, expected) => {
  expect(search(query)[0]).toBe(expected)
})

describe('the order', () => {
  test('puts the larger of two Cities with one name first, and says where each is', () => {
    const found = search('paris')
    expect(found[0]).toBe('Paris: Capital City in Île-de-France, France')
    expect(found[1]).toMatch(/^Paris: City in .+, United States$/)
    expect(search('paris, texas')[0]).toBe('Paris: City in Texas, United States')
  })

  test('puts the Country called Georgia before anything that only has the word', () => {
    const found = search('georgia')
    expect(found[0]).toBe('Georgia: Country in Asia')
    expect(found).toContain(
      'South Georgia and the South Sandwich Islands: Territory in South America',
    )
  })

  test.each([
    ['mercury', 'Mercury: Planet'],
    ['mer', 'Mercury: Planet'],
    ['mars', 'Mars: Planet'],
    ['sat', 'Saturn: Planet'],
    ['ven', 'Venus: Planet'],
    ['moon', 'Moon: Earth’s moon'],
  ])('a town never pushes a planet down: %s', (query, expected) => {
    expect(search(query)[0]).toBe(expected)
  })

  test('puts an exact name before a longer one of any kind', () => {
    expect(search('york')[0]).toMatch(/^York: City in England/)
    // Orion is a constellation, and there are larger towns whose names go on.
    expect(search('orion')[0]).toBe('Orion: Constellation')
  })

  test('Countries come before a crowd of satellites', () => {
    expect(search('s').indexOf('Spain: Country in Europe')).toBeLessThan(
      search('s').findIndex((name) => name.includes('Starlink')),
    )
  })
})

test('finds everything else while the City list is on its way', () => {
  expect(search('paris', null)).toEqual([])
  expect(search('france', null)).toEqual(['France: Country in Europe'])
  expect(search('jupiter', null)).toEqual(['Jupiter: Planet'])
})

test.each(['', '  ', 'zzzz'])('%j finds nothing', (query) => {
  expect(search(query)).toEqual([])
})

test('each other name belongs to a Landmark', () => {
  expect(Object.keys(OTHER_NAMES).filter((id) => findLandmark(id) === null)).toEqual([])
})
