import { describe, expect, test } from 'vitest'
import FACTS from '../landmarks/facts.json?raw'
import type { LandmarkFacts } from '../landmarks/facts.ts'
import { COUNTRIES } from '../landmarks/landmarks.ts'
import CITIES from './cities.txt?raw'
import { describeArea, findCities, readCities } from './cities.ts'
import { normaliseName } from './normalise-name.ts'

const cities = readCities(CITIES)
const { lands }: LandmarkFacts = JSON.parse(FACTS)

const named = (query: string) => findCities(cities, query)[0]?.city

/** The first few places found, as the picker lists them. */
const search = (query: string, count = 1) =>
  findCities(cities, query)
    .slice(0, count)
    .map(({ city }) => `${city.name}, ${describeArea(city)}`)

test.each([
  ['São Paulo', 'sao paulo'],
  ['İzmir', 'izmir'],
  ['Diyarbakır', 'diyarbakir'],
  ['Łódź', 'lodz'],
  ['Tromsø', 'tromso'],
  ['Gießen', 'giessen'],
  ['Xi’an', 'xian'],
  ["Xi'an", 'xian'],
  ['  Stratford-upon-Avon ', 'stratford upon avon'],
  ['St. Louis', 'st louis'],
])('normaliseName reduces %j to %j', (name, expected) => {
  expect(normaliseName(name)).toBe(expected)
})

describe('searching', () => {
  test.each([
    ['london', 'London, England, United Kingdom'],
    ['LONDON', 'London, England, United Kingdom'],
    ['sao paulo', 'São Paulo, São Paulo, Brazil'],
    ['São Paulo', 'São Paulo, São Paulo, Brazil'],
    ['zurich', 'Zürich, Zurich, Switzerland'],
    ['lodz', 'Łódź, Łódź Voivodeship, Poland'],
    ['cologne', 'Köln, North Rhine-Westphalia, Germany'],
    ['münchen', 'Munich, Bavaria, Germany'],
    ['singapore', 'Singapore, Singapore'],
  ])('%s finds %s first', (query, expected) => {
    expect(search(query)).toEqual([expected])
  })

  test('finds a later word in a name, but not the middle of a word', () => {
    expect(search('orleans', 5)).toContain('New Orleans, Louisiana, United States')
    expect(findCities(cities, 'ondon')).toEqual([])
  })

  test('puts an exact name before a longer one', () => {
    const names = findCities(cities, 'york').map(({ city }) => city.name)
    expect(names[0]).toBe('York')
    expect(names).toContain('New York City')
  })

  test('says which other name matched', () => {
    expect(findCities(cities, 'cologne')[0]?.matchedName).toBe('Cologne')
    expect(findCities(cities, 'koln')[0]?.matchedName).toBeNull()
  })

  test('a comma narrows the search to a region or country', () => {
    expect(search('paris')).toEqual(['Paris, Île-de-France, France'])
    expect(search('paris, texas')).toEqual(['Paris, Texas, United States'])
    expect(search('london, canada')).toEqual(['London, Ontario, Canada'])
    expect(search('london, on')).toEqual(['London, Ontario, Canada'])
    expect(search('london,')).toEqual(['London, England, United Kingdom'])
  })

  test.each(['', '   ', ',', ', france', 'zzzz'])('%j finds nothing', (query) => {
    expect(findCities(cities, query)).toEqual([])
  })
})

describe('the city list', () => {
  test('has sensible places only', () => {
    expect(cities.length).toBeGreaterThan(30_000)
    for (const { city, searchNames } of cities) {
      const { name, latitude, longitude, heightKm, country } = city
      expect(name).not.toBe('')
      expect(country).toMatch(/^.{3,}$/) // A name, and not a code that could not be looked up.
      expect(Math.abs(latitude)).toBeLessThanOrEqual(90)
      expect(Math.abs(longitude)).toBeLessThanOrEqual(180)
      expect(heightKm).toBeGreaterThan(-0.5)
      expect(heightKm).toBeLessThan(6)
      // Anything else could not be typed on an ordinary keyboard.
      for (const searchName of searchNames) expect(searchName).toMatch(/^[a-z0-9 ]+$/)
    }
  })

  test('tells every pair of cities with the same name apart', () => {
    const labels = cities.map(({ city }) => `${normaliseName(city.name)}, ${describeArea(city)}`)
    expect(new Set(labels).size).toBe(labels.length)
  })

  test('gives heights in kilometres', () => {
    const denver = findCities(cities, 'denver, colorado')[0]?.city
    expect(denver?.heightKm).toBeCloseTo(1.6, 1)
  })

  test('gives each its number, population, time zone and land', () => {
    expect(named('london')).toMatchObject({
      id: 2643743,
      population: 8_961_989,
      timeZone: 'Europe/London',
      land: 'GB',
      isCapital: true,
    })
    // Its zone is not that of the largest city in its country.
    expect(named('los angeles')?.timeZone).toBe('America/Los_Angeles')
    expect(named('manchester')?.isCapital).toBe(false)
    // Nobody lives there since the volcano erupted.
    expect(named('plymouth, montserrat')?.population).toBeNull()
  })

  test('has a different number for each, and a time zone that browsers know', () => {
    expect(new Set(cities.map(({ city }) => city.id)).size).toBe(cities.length)
    for (const timeZone of new Set(cities.map(({ city }) => city.timeZone))) {
      expect(() => new Intl.DateTimeFormat('en-GB', { timeZone })).not.toThrow()
    }
  })

  test('has every Capital in the facts, each marked as one, and marks no other', () => {
    const wanted = Object.values(lands).flatMap(({ capitals = [] }) =>
      capitals.flatMap(({ role, geonameId }) =>
        geonameId === undefined || role === 'mainTown' ? [] : [geonameId],
      ),
    )
    const marked = cities.flatMap(({ city }) => (city.isCapital ? [city.id] : []))
    expect(marked.toSorted((a, b) => a - b)).toEqual(wanted.toSorted((a, b) => a - b))
    const without = COUNTRIES.filter(({ id }) => {
      const capitals = lands[id]?.capitals ?? []
      return capitals.length === 0 || capitals.some(({ geonameId }) => geonameId === undefined)
    })
    expect(without).toEqual([])
  })

  test('agrees with the globe about lands with an entry of their own', () => {
    expect(named('hargeysa')?.land).toBe('somaliland')
    expect(named('kyrenia')?.land).toBe('northern-cyprus')
    expect(named('nicosia')?.land).toBe('CY')
    expect(named('laayoune')?.land).toBe('EH')
    expect(named('ahfir')?.land).toBe('MA')
    // Too small for the shapes, so it has no entry.
    expect(cities.filter(({ city }) => city.land === null).map(({ city }) => city.name)).toEqual([
      'Gibraltar',
    ])
  })
})
