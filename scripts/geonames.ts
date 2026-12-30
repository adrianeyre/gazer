import { formatPosition } from '../src/astro/coordinates.ts'
import type { Position } from '../src/astro/place.ts'
import { normaliseName } from '../src/data/cities/normalise-name.ts'
import type { LandmarkFacts } from '../src/data/landmarks/facts.ts'
import type { LandmarkId } from '../src/data/landmarks/landmarks.ts'

/** Rows from the GeoNames files, described at https://download.geonames.org/export/dump/readme.txt */
export interface GeoNamesRows {
  /** cities15000.txt */
  cities: string[]
  /** admin1CodesASCII.txt */
  regions: string[]
  /** countryInfo.txt */
  countries: string[]
  /** alternateNamesV2.txt, which is large enough that it has to be read in pieces. */
  otherNames: AsyncIterable<string> | Iterable<string>
  /** The GeoNames number of every Capital in the facts. GeoNames' own marks are not reliable. */
  capitals: ReadonlySet<string>
  /** The Country or Territory that the globe shows at a place, or null at sea. */
  landAt: (position: Position) => LandmarkId | null
}

/**
 * Lands that have their own entry on the globe (ADR-0009), by the country that GeoNames counts their
 * cities in. The shapes on the globe say which cities those are. They do not decide for any other
 * land, because they are too coarse for a city that is right by a border.
 */
const WITHIN: Readonly<Record<string, LandmarkId>> = {
  SO: 'somaliland',
  CY: 'northern-cyprus',
  MA: 'EH',
}
/** Cities where neither GeoNames nor the shapes are right. */
const LAND_OF: Readonly<Record<string, LandmarkId>> = {
  // Nicosia is divided, and is the Capital of Cyprus.
  146268: 'CY',
  // Israeli settlements in the West Bank. GeoNames counts the others there in Palestine.
  8199394: 'PS',
  8199378: 'PS',
  // Zeila, which is on a spit that the shapes leave out.
  52078: 'somaliland',
}

/** Parts of a city, and places that are abandoned, destroyed or historical. */
const LEFT_OUT = new Set(['PPLX', 'PPLH', 'PPLQ', 'PPLW'])

const NO_HEIGHT = '-9999'

/** The GeoNames numbers of the Capitals in the facts. A main town is not a Capital. */
export function capitalNumbers({ lands }: Pick<LandmarkFacts, 'lands'>): Set<string> {
  return new Set(
    Object.values(lands)
      .flatMap(({ capitals = [] }) => capitals)
      .flatMap(({ role, geonameId }) =>
        geonameId === undefined || role === 'mainTown' ? [] : [String(geonameId)],
      ),
  )
}

interface Row {
  id: string
  name: string
  region: string
  country: string
  latitude: number
  longitude: number
  height: string
  population: number
  timeZone: string
}

/**
 * Makes the city list: a line for each city, the largest first, with its name, other names separated
 * by `|`, region, country code, latitude, longitude, height in metres, GeoNames number in base 36,
 * population, time zone, `C` for a Capital, and the Landmark it is in if that is not its country. The
 * time zone is empty if it is that of the country's largest city, and so is a population that is not
 * known. Empty columns at the end are left out.
 */
export async function convertCities(source: GeoNamesRows): Promise<string> {
  const regions = new Map(
    source.regions.map((line) => {
      const [code = '', name = ''] = line.split('\t')
      return [code, name]
    }),
  )
  const cities = source.cities
    .map((line) => line.split('\t'))
    .filter((fields) => !LEFT_OUT.has(fields[7] ?? '') || source.capitals.has(fields[0] ?? ''))
    .map((fields): Row => {
      const country = fields[8] ?? ''
      return {
        id: fields[0] ?? '',
        name: fields[1] ?? '',
        region: regions.get(`${country}.${fields[10]}`) ?? '',
        country,
        latitude: Number(fields[4]),
        longitude: Number(fields[5]),
        height: fields[16] === NO_HEIGHT ? '0' : (fields[16] ?? '0'),
        population: Number(fields[14]),
        timeZone: fields[17] ?? '',
      }
    })
    .toSorted((a, b) => b.population - a.population || Number(a.id) - Number(b.id))

  const otherNames = await readOtherNames(source, cities)
  const lookAlikes = Map.groupBy(cities, lookAlikeKey)

  // A few cities share a name and a region, so say where each one is.
  const distinctRegion = (city: Row) =>
    lookAlikes.get(lookAlikeKey(city))?.length === 1
      ? city.region
      : `${city.region} (${formatPosition(city, 1)})`.trimStart()

  function landWithin(city: Row): LandmarkId | null {
    const within = WITHIN[city.country]
    return within !== undefined && source.landAt(city) === within ? within : null
  }

  const mainZones = new Map<string, string>()
  const seen = new Set<string>()
  const lines: string[] = []
  for (const city of cities) {
    const { id, name, country, latitude, longitude, height, population, timeZone } = city
    const region = distinctRegion(city)
    // GeoNames lists a few cities twice.
    const key = lookAlikeKey({ ...city, region })
    if (seen.has(key)) continue
    seen.add(key)
    const land = LAND_OF[id] ?? landWithin(city) ?? country
    const mainZone = mainZones.get(country)
    if (mainZone === undefined) mainZones.set(country, timeZone)
    lines.push(
      [
        name,
        (otherNames.get(id) ?? []).join('|'),
        region,
        country,
        // About a kilometre, which is much smaller than a city.
        latitude.toFixed(2),
        longitude.toFixed(2),
        height,
        Number(id).toString(36),
        population || '',
        timeZone === mainZone ? '' : timeZone,
        source.capitals.has(id) ? 'C' : '',
        land === country ? '' : land,
      ]
        .join('\t')
        .trimEnd(),
    )
  }
  const missing = source.capitals.difference(new Set(cities.map(({ id }) => id)))
  if (missing.size > 0) throw new Error(`Not in GeoNames: ${[...missing].join(', ')}`)
  return `${lines.join('\n')}\n`
}

/** Finds current names in English or the country's main language that a search would tell apart. */
async function readOtherNames({ countries, otherNames }: GeoNamesRows, cities: Row[]) {
  const mainLanguages = new Map(
    countries
      .filter((line) => !line.startsWith('#'))
      .map((line) => {
        const fields = line.split('\t')
        return [fields[0] ?? '', /^[a-z]+/.exec(fields[15] ?? '')?.[0]]
      }),
  )
  const byId = new Map(
    cities.map(({ id, name, country }) => [
      id,
      { language: mainLanguages.get(country), seen: new Set([normaliseName(name)]) },
    ]),
  )
  const found = new Map<string, string[]>()
  for await (const line of otherNames) {
    const [, id = '', language = '', name = '', , , isColloquial, isHistoric] = line.split('\t')
    const city = byId.get(id)
    if (!city || isColloquial === '1' || isHistoric === '1') continue
    if (language !== 'en' && language !== city.language) continue
    const normalised = normaliseName(name)
    if (!/^[a-z0-9 ]+$/.test(normalised) || city.seen.has(normalised)) continue
    city.seen.add(normalised)
    found.set(id, [...(found.get(id) ?? []), name.replaceAll('|', ' ')])
  }
  return found
}

function lookAlikeKey({ name, region, country }: Row): string {
  return `${normaliseName(name)}\t${region}\t${country}`
}
