import {
  compareNames,
  findCities,
  type City,
  type CityList,
  type Closeness,
} from '../../data/cities/cities.ts'
import { normaliseName } from '../../data/cities/normalise-name.ts'
import {
  CONTINENTS,
  findLandmark,
  LANDS,
  type Landmark,
  type LandmarkId,
} from '../../data/landmarks/landmarks.ts'
import { OTHER_NAMES } from '../../data/landmarks/other-names.ts'
import { cityLandmark } from '../../store/city-store.ts'
import { text } from '../../text/text.ts'
import { rankObjects, type Findable } from './find-objects.ts'

/** A Landmark that was found. */
export interface FoundLandmark {
  landmark: LandmarkId
  name: string
  /** What kind of thing it is, and where, in words. */
  kind: string
}

/** What a search finds: a Sky Object or a Landmark. */
export type Found = Findable | FoundLandmark

const SEARCHABLE = [
  ...CONTINENTS.map((one) => ({ ...one, kind: 'continent' as const })),
  ...LANDS,
].map((landmark) => ({
  landmark,
  names: [landmark.name, ...(OTHER_NAMES[landmark.id] ?? [])].map((name) => ({
    name,
    words: normaliseName(name),
  })),
}))

/**
 * Finds Sky Objects and Landmarks by name. The closest matches come first. Of those as close, the Sun,
 * the Moon and the planets come first, then other fixed things in the sky, then continents, Countries
 * and Territories, then satellites and planes, and then Cities, the largest first. `cities` is null
 * while the list is on its way.
 */
export function findEverything(
  sky: readonly Findable[],
  cities: CityList | null,
  query: string,
): Found[] {
  const wanted = normaliseName(query)
  if (wanted === '') return []
  const found: { one: Found; rank: number; group: number }[] = []

  for (const { one, rank } of rankObjects(sky, query)) {
    const { kind } = one.object
    const isBody = kind === 'body' || kind === 'earth'
    const isMoving = kind === 'satellite' || kind === 'aircraft'
    found.push({
      one,
      // The start of a planet's name is enough, or a town called "Mer" would come before Mercury.
      rank: isBody && rank === 1 ? 0 : rank,
      group: isBody ? 0 : isMoving ? 3 : 1,
    })
  }

  for (const { landmark, name, closeness } of matchLandmarks(query)) {
    const isOther = name !== landmark.name
    found.push({
      one: {
        landmark: landmark.id,
        name: isOther ? text.search.alsoCalled(landmark.name, name) : landmark.name,
        kind: describeLandmark(landmark),
      },
      rank: closeness,
      group: 2,
    })
  }

  for (const { city, matchedName, closeness } of cities ? findCities(cities, query) : []) {
    found.push({
      one: {
        landmark: cityLandmark(city),
        name: matchedName === null ? city.name : text.search.alsoCalled(city.name, matchedName),
        kind: describeCity(city),
      },
      rank: closeness,
      group: 4,
    })
  }
  // Sorting keeps the order of those that are equal, which is the largest City first.
  return found.toSorted((a, b) => a.rank - b.rank || a.group - b.group).map(({ one }) => one)
}

/** The continents, Countries and Territories that match, with the name that does. */
export function matchLandmarks(query: string) {
  const wanted = normaliseName(query)
  if (wanted === '') return []
  return SEARCHABLE.flatMap(({ landmark, names }) => {
    const best = bestMatch(names, wanted)
    return best ? [{ landmark, ...best }] : []
  })
}

function bestMatch(names: readonly { name: string; words: string }[], wanted: string) {
  let best: { name: string; closeness: Closeness } | null = null
  // People leave out the apostrophe of "Côte d’Ivoire", or put a space there.
  const joined = wanted.replaceAll(' ', '')
  for (const { name, words } of names) {
    // "The Gambia" starts with "Gambia" as far as anyone who types it is concerned.
    const closeness =
      words.replaceAll(' ', '') === joined
        ? 0
        : (compareNames(words.replace(/^the /, ''), wanted) ?? compareNames(words, wanted))
    if (closeness !== null && (!best || closeness < best.closeness)) best = { name, closeness }
  }
  return best
}

/** Such as "Country in Europe". */
function describeLandmark(landmark: Landmark): string {
  if (landmark.kind === 'continent') return text.search.continent
  const continent = findLandmark(landmark.continent)?.name ?? ''
  return landmark.kind === 'country'
    ? text.search.country(continent)
    : text.search.territory(continent)
}

/** The Country or Territory that a City is in, as the globe has it. */
export const nameLand = (city: City): string =>
  (city.land !== null && findLandmark(city.land)?.name) || city.country

/** Such as "City in Texas, United States". */
function describeCity(city: City): string {
  const land = nameLand(city)
  const area = city.region === '' || city.region === land ? land : `${city.region}, ${land}`
  return city.isCapital ? text.search.capital(area) : text.search.city(area)
}
