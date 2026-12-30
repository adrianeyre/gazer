import type { Place } from '../../astro/place.ts'
import { findLandmark, type LandmarkId } from '../landmarks/landmarks.ts'
import CITIES_URL from './cities.txt?url'
import { normaliseName } from './normalise-name.ts'

export interface City extends Place {
  /** Its GeoNames number, which stays the same when the list is made again. */
  id: number
  name: string
  /** What else it is called in English, or in the main language of its country. */
  otherNames: string[]
  /** Its state, province or similar. It may be empty. */
  region: string
  country: string
  /** The Country or Territory it is in, as on the globe, or null if that has no entry there. */
  land: LandmarkId | null
  /** Null if it is not known. */
  population: number | null
  timeZone: string
  isCapital: boolean
}

export interface CityMatch {
  city: City
  /** The other name that was searched for, if it was not the main one. */
  matchedName: string | null
  closeness: Closeness
}

/** 0 is the same name, 1 is one that starts the same way, and 2 is one with a later word that does. */
export type Closeness = 0 | 1 | 2

export type CityList = readonly SearchableCity[]

interface SearchableCity {
  prepare: () => void
  readonly city: City
  /** The main name, then each of the others. */
  readonly searchNames: readonly string[]
  readonly searchArea: string
}

/** Works out what to search only when something asks, because that takes most of the time. */
class LazyCity implements SearchableCity {
  readonly city: City
  readonly #code: string
  #names: readonly string[] | null = null
  #area: string | null = null

  constructor(city: City, code: string) {
    this.city = city
    this.#code = code
  }
  get searchNames() {
    this.#names ??= [this.city.name, ...this.city.otherNames].map(normaliseName)
    return this.#names
  }
  prepare() {
    return [this.searchNames, this.searchArea]
  }
  get searchArea() {
    const { region, country } = this.city
    this.#area ??= normaliseName(`${region} ${country} ${this.#code}`)
    return this.#area
  }
}

/** About how many can be made ready for a search between two frames, on a slow phone. */
const AT_ONCE = 1000

/** Makes the list ready for a quick first search, a few at a time so that nothing stutters. */
export function prepareSearch(cities: CityList, from = 0) {
  const next = cities.slice(from, from + AT_ONCE)
  if (next.length === 0) return
  for (const one of next) one.prepare()
  setTimeout(() => prepareSearch(cities, from + AT_ONCE))
}

const TIMEOUT_MS = 30_000

let loaded: Promise<CityList> | undefined

/** Gets the city list, which is downloaded once. Rejects if it cannot be, and then tries afresh. */
export function loadCities(): Promise<CityList> {
  loaded ??= downloadCities().catch((error: unknown) => {
    loaded = undefined
    throw error
  })
  return loaded
}

async function downloadCities(): Promise<CityList> {
  const response = await fetch(CITIES_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`The city list gave HTTP ${response.status}`)
  return readCities(await response.text())
}

/** Reads the file that `scripts/convert-cities.ts` makes, which puts the largest cities first. */
export function readCities(text: string): CityList {
  const countries = new Intl.DisplayNames('en-GB', { type: 'region' })
  /** Asking for each of these every time would take most of the time. */
  const countryNames = new Map<string, string>()
  /** By country, the zone of its largest city, which the file does not repeat. */
  const mainZones = new Map<string, string>()
  return text
    .trimEnd()
    .split('\n')
    .map((line) => {
      const [name = '', others = '', region = '', code = '', ...rest] = line.split('\t')
      const [latitude, longitude, height, id = '', population, zone = '', capital, land] = rest
      const timeZone = zone || (mainZones.get(code) ?? '')
      if (!mainZones.has(code)) mainZones.set(code, timeZone)
      const otherNames = others === '' ? [] : others.split('|')
      const country = countryNames.get(code) ?? countries.of(code) ?? code
      countryNames.set(code, country)
      return new LazyCity(
        {
          id: parseInt(id, 36),
          name,
          otherNames,
          region,
          country,
          land: findLandmark(land ?? code)?.id ?? null,
          population: population ? Number(population) : null,
          timeZone,
          isCapital: capital === 'C',
          latitude: Number(latitude),
          longitude: Number(longitude),
          heightKm: Number(height) / 1000,
        },
        code,
      )
    })
}

/**
 * Finds cities by the start of any word in their name, with the closest matches first and then the
 * largest. Anything after a comma narrows the search to a region or country, as in "Paris, Texas".
 */
export function findCities(cities: CityList, query: string): CityMatch[] {
  const [nameQuery = '', ...areaQuery] = query.split(',').map(normaliseName)
  if (nameQuery === '') return []
  const areas = areaQuery.filter((area) => area !== '')

  const byCloseness: Record<Closeness, CityMatch[]> = { 0: [], 1: [], 2: [] }
  for (const { city, searchNames, searchArea } of cities) {
    if (!areas.every((area) => hasWordStarting(searchArea, area))) continue
    let best: Closeness | null = null
    let bestName = 0
    for (const [index, name] of searchNames.entries()) {
      const closeness = compareNames(name, nameQuery)
      if (closeness !== null && (best === null || closeness < best)) {
        best = closeness
        bestName = index
      }
    }
    if (best === null) continue
    byCloseness[best].push({
      city,
      matchedName: bestName === 0 ? null : (city.otherNames[bestName - 1] ?? null),
      closeness: best,
    })
  }
  return [...byCloseness[0], ...byCloseness[1], ...byCloseness[2]]
}

/** How well a name matches what was typed, or null if it does not. Both are from `normaliseName`. */
export function compareNames(name: string, query: string): Closeness | null {
  if (name === query) return 0
  if (name.startsWith(query)) return 1
  return hasWordStarting(name, query) ? 2 : null
}

function hasWordStarting(text: string, start: string): boolean {
  return text.startsWith(start) || text.includes(` ${start}`)
}

/** Where a city is, in words, such as "Ontario, Canada". */
export function describeArea({ region, country }: City): string {
  return region === '' ? country : `${region}, ${country}`
}
