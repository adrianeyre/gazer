import { findCities, type City, type CityList } from '../../data/cities/cities.ts'
import { normaliseName } from '../../data/cities/normalise-name.ts'
import { CONTINENTS, LANDS, type ContinentId } from '../../data/landmarks/landmarks.ts'
import { matchLandmarks } from '../search/find-landmarks.ts'

/** The most Cities that narrowing the list shows. More than that is not narrow. */
export const MOST_FOUND = 200

/** A Country or Territory, and the Cities in it, the largest first. */
export interface ListedLand {
  /** Its identity, or its name if the globe has no entry for it. */
  key: string
  name: string
  hasCard: boolean
  cities: readonly City[]
}

export interface ListedContinent {
  id: ContinentId
  name: string
  /** By name. */
  lands: readonly ListedLand[]
}

/** Where to list the few lands that have Cities, but are too small for the globe's own shapes. */
const WITHOUT_ENTRY: Readonly<Record<string, ContinentId>> = { Gibraltar: 'europe' }

/** What a City is listed under. */
const landKey = ({ land, country }: City) => land ?? country

/** The article does not count, so that "The Gambia" is under G. */
const sortName = (name: string) => normaliseName(name).replace(/^the /, '')

const CONTINENT_LANDS = CONTINENTS.map(({ id, name }) => ({
  id,
  name,
  lands: [
    ...LANDS.filter(({ continent }) => continent === id).map((land) => ({
      key: land.id,
      name: land.name,
      hasCard: true,
    })),
    ...Object.entries(WITHOUT_ENTRY)
      .filter(([, continent]) => continent === id)
      .map(([country]) => ({ key: country, name: country, hasCard: false })),
  ].toSorted((a, b) => (sortName(a.name) < sortName(b.name) ? -1 : 1)),
}))

const lists = new WeakMap<CityList, readonly ListedContinent[]>()
const WITHOUT_CITIES = groupCities([])

/** Every Landmark. `cities` is null while the list of them is on its way. */
export function listLandmarks(cities: CityList | null): readonly ListedContinent[] {
  if (!cities) return WITHOUT_CITIES
  const known = lists.get(cities)
  if (known) return known
  const list = groupCities(cities.map(({ city }) => city))
  lists.set(cities, list)
  return list
}

function groupCities(cities: readonly City[]): readonly ListedContinent[] {
  const byLand = Map.groupBy(cities, landKey)
  return CONTINENT_LANDS.map(({ lands, ...continent }) => ({
    ...continent,
    lands: lands.map((land) => ({ ...land, cities: byLand.get(land.key) ?? [] })),
  }))
}

export interface NarrowedList {
  continents: readonly ListedContinent[]
  /** How many Landmarks match, whether or not they are all shown. */
  found: number
  /** How many of them show. */
  shown: number
}

/** The part of the list whose names match, under the same headings. */
export function narrowLandmarks(cities: CityList | null, query: string): NarrowedList {
  const matches = new Set<string>(matchLandmarks(query).map(({ landmark }) => landmark.id))
  const found = cities ? findCities(cities, query).map(({ city }) => city) : []
  const continents = groupCities(found.slice(0, MOST_FOUND))
    .map((continent) => ({
      ...continent,
      lands: continent.lands.filter((land) => matches.has(land.key) || land.cities.length > 0),
    }))
    .filter(({ id, lands }) => matches.has(id) || lands.length > 0)
  return {
    continents,
    found: matches.size + found.length,
    shown: matches.size + Math.min(MOST_FOUND, found.length),
  }
}
