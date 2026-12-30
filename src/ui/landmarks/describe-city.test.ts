import { expect, test } from 'vitest'
import { findCapitalOf, describeCity } from './describe-city.ts'
import type { City } from '../../data/cities/cities.ts'
import type { LandFacts, LandmarkFacts } from '../../data/landmarks/facts.ts'

const TROMSO: City = {
  id: 3133895,
  name: 'Tromsø',
  otherNames: [],
  region: 'Troms',
  country: 'Norway',
  land: 'NO',
  population: 41_915,
  timeZone: 'Europe/Oslo',
  isCapital: false,
  latitude: 69.6489,
  longitude: 18.95508,
  heightKm: 0.01,
}
const LONDON = { name: 'London', latitude: 51.5085, longitude: -0.1257, heightKm: 0 }
const NOON = new Date('2026-12-29T11:00:00Z')

const say = (city: City, observer: typeof LONDON | null, time = NOON) =>
  Object.fromEntries(describeCity(city, observer, time))

test('says everything that is known', () => {
  expect(say(TROMSO, LONDON)).toEqual({
    region: 'Troms',
    population: '41,900',
    height: '10 m',
    // In the polar night, the Sun is not up even at noon.
    time: '12:00, night',
    distance: '2,248 km',
  })
})

test('at midnight in June, it is day there', () => {
  expect(say(TROMSO, null, new Date('2026-06-20T22:00:00Z')).time).toBe(
    '00:00 (Sun 21 Jun 2026), daytime',
  )
})

test('leaves out what is not known', () => {
  const bare = { ...TROMSO, population: null, region: '' }
  expect(Object.keys(say(bare, null))).toEqual(['height', 'time'])
})

test('says so where the Observer is', () => {
  expect(say(TROMSO, TROMSO).distance).toBe('You’re here')
})

test('leaves out what the list adds to tell two Cities apart', () => {
  const region = 'Hebei (36.2° N, 113.1° E)'
  expect(say({ ...TROMSO, region }, null).region).toBe('Hebei')
})

const land = (capitals: LandFacts['capitals']): LandFacts => ({
  ...(capitals && { capitals }),
  areaKm2: 1,
  timeZones: [],
  neighbours: [],
})

test('finds what a City is the Capital of', () => {
  const lands: LandmarkFacts['lands'] = {
    ZA: land([
      { name: 'Pretoria', role: 'government', geonameId: 1 },
      { name: 'Cape Town', role: 'parliament', geonameId: 2 },
    ]),
    BQ: land([{ name: 'Kralendijk', role: 'mainTown', geonameId: 3 }]),
    FR: land([{ name: 'Paris', geonameId: 4 }]),
    AQ: land([]),
  }
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the continents are not looked at
  const facts = { lands, continents: {} } as unknown as LandmarkFacts
  expect(findCapitalOf(facts, { id: 2 })).toEqual([{ land: 'ZA', role: 'parliament' }])
  expect(findCapitalOf(facts, { id: 4 })).toEqual([{ land: 'FR', role: null }])
  expect(findCapitalOf(facts, { id: 3 })).toEqual([])
  expect(findCapitalOf(facts, { id: 5 })).toEqual([])
})
