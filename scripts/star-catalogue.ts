import { angleBetween } from '../src/astro/sky-position.ts'
import type { Constellation } from '../src/data/catalogs/constellations.ts'
import type { Star } from '../src/data/catalogs/star-format.ts'
import type { StarDetailRow } from '../src/data/catalogs/star-details.ts'
import { splitCsvRow } from '../src/data/satellites/csv.ts'
import { GENITIVES } from './genitives.ts'

const FAINTEST = 6.5
const MOST_NAMES = 100
/** A star this near a brighter one, in degrees, cannot be told apart from it by eye. */
const COMPANION_DISTANCE = 0.1
/** How far the end of a constellation line may be from its star, in degrees. */
const LINE_END_DISTANCE = 0.01
/** The colour of a white star, for the few whose colour is unknown. */
const UNKNOWN_COLOUR = 0.3

export interface CatalogueStar extends Star {
  /** Empty for most stars. */
  name: string
  details: StarDetailRow
}

/** The database gives this distance, in parsecs, for whatever is too far to measure. */
const UNKNOWN_DISTANCE = 100_000
const LIGHT_YEARS_PER_PARSEC = 3.261564

const GREEK: Readonly<Record<string, string>> = {
  Alp: 'Alpha',
  Bet: 'Beta',
  Gam: 'Gamma',
  Del: 'Delta',
  Eps: 'Epsilon',
  Zet: 'Zeta',
  Eta: 'Eta',
  The: 'Theta',
  Iot: 'Iota',
  Kap: 'Kappa',
  Lam: 'Lambda',
  Mu: 'Mu',
  Nu: 'Nu',
  Xi: 'Xi',
  Omi: 'Omicron',
  Pi: 'Pi',
  Rho: 'Rho',
  Sig: 'Sigma',
  Tau: 'Tau',
  Ups: 'Upsilon',
  Phi: 'Phi',
  Chi: 'Chi',
  Psi: 'Psi',
  Ome: 'Omega',
}
const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** What astronomers call a star, such as "Alpha Centauri", "61 Cygni" or "HD 10180". */
export function designate(row: {
  bayer: string
  flamsteed: string
  constellation: string
  draper: string
}): string | null {
  const of = GENITIVES[row.constellation]
  const [letter = '', part = ''] = row.bayer.split('-')
  const greek = GREEK[letter]
  if (of && greek) return `${greek}${part && (RAISED[Number(part)] ?? '')} ${of}`
  if (of && row.flamsteed) return `${row.flamsteed} ${of}`
  return row.draper ? `HD ${row.draper}` : null
}

/** The parts of d3-celestial's files that are used. Longitudes are right ascension, -180 to 180. */
export interface ConstellationNames {
  features: {
    id: string
    properties: { name: string; rank: string }
    geometry: { coordinates: number[] }
  }[]
}
export interface ConstellationLines {
  features: { id: string; geometry: { coordinates: number[][][] } }[]
}

/** Reads the HYG database's rows, the first of which names the columns. The brightest star is first. */
export function convertStars([header = '', ...rows]: readonly string[]): CatalogueStar[] {
  const columns = splitCsvRow(header)
  const column = (name: string) => {
    const index = columns.indexOf(name)
    if (index === -1) throw new Error(`The star catalogue has no column "${name}"`)
    return index
  }
  const [id, hipparcos, name] = [column('id'), column('hip'), column('proper')]
  const [hours, declination] = [column('ra'), column('dec')]
  const [magnitude, colour] = [column('mag'), column('ci')]
  const [distance, spectrum, draper] = [column('dist'), column('spect'), column('hd')]
  const [bayer, flamsteed, constellation] = [column('bayer'), column('flam'), column('con')]

  function describe(row: readonly string[]): StarDetailRow {
    const parsecs = Number(row[distance])
    return [
      parsecs > 0 && parsecs < UNKNOWN_DISTANCE
        ? Number((parsecs * LIGHT_YEARS_PER_PARSEC).toPrecision(4))
        : null,
      // Its companion's, and not its own.
      row[spectrum]?.includes('comp') ? null : row[spectrum] || null,
      designate({
        bayer: row[bayer] ?? '',
        flamsteed: row[flamsteed] ?? '',
        constellation: row[constellation] ?? '',
        draper: row[draper] ?? '',
      }),
    ]
  }

  const bright = rows
    .map(splitCsvRow)
    // The first entry is the Sun.
    .filter((row) => row[id] !== '0' && row[magnitude] && Number(row[magnitude]) <= FAINTEST)
    .map((row) => ({
      id: Number(row[id]),
      isFromHipparcos: row[hipparcos] !== '',
      name: row[name] ?? '',
      rightAscension: Number(row[hours]) * 15,
      declination: Number(row[declination]),
      magnitude: Number(row[magnitude]),
      colourIndex: row[colour] ? Number(row[colour]) : UNKNOWN_COLOUR,
      details: describe(row),
    }))
    .toSorted((a, b) => a.magnitude - b.magnitude || a.id - b.id)

  // The database adds the companions of some double stars from another catalogue, although Hipparcos
  // already counts their light in the brighter star.
  return bright
    .filter(
      (star, index) =>
        star.isFromHipparcos ||
        !bright.slice(0, index).some((other) => apart(star, other) < COMPANION_DISTANCE),
    )
    .map(({ id: _id, isFromHipparcos: _isFromHipparcos, ...star }) => star)
}

/** The brightest stars with names, given by their places in the list. */
export function nameStars(stars: readonly CatalogueStar[]): { star: number; name: string }[] {
  return stars
    .flatMap(({ name }, star) => (name === '' ? [] : [{ star, name }]))
    .slice(0, MOST_NAMES)
}

/** Joins up the stars of each constellation. The best known come first, and then by their letters. */
export function convertConstellations(
  names: ConstellationNames,
  lines: ConstellationLines,
  stars: readonly Star[],
): Constellation[] {
  const byId = Map.groupBy(names.features, ({ id }) => id)
  return [...byId]
    .map(([id, parts]) => {
      const rank = Math.min(...parts.map(({ properties }) => Number(properties.rank)))
      const [name = ''] = parts.map(({ properties }) => properties.name)
      return {
        rank,
        constellation: {
          id,
          // "Serpens Caput" and "Serpens Cauda" are both Serpens.
          name: parts.length === 1 ? name : name.replace(/ .*/, ''),
          labels: parts.map(({ properties, geometry }) => ({
            text: properties.name,
            ...toEquatorial(geometry.coordinates),
          })),
          lines: lines.features
            .filter((feature) => feature.id === id)
            .flatMap(({ geometry }) => geometry.coordinates)
            .map((line) => line.map((end) => findStar(id, toEquatorial(end), stars))),
        },
      }
    })
    .toSorted((a, b) => a.rank - b.rank || (a.constellation.id < b.constellation.id ? -1 : 1))
    .map(({ constellation }) => constellation)
}

/** The brightest star at the end of a line, which is the first, because the stars are in order. */
function findStar(id: string, end: Position, stars: readonly Star[]): number {
  const index = stars.findIndex((star) => apart(star, end) < LINE_END_DISTANCE)
  if (index === -1) {
    throw new Error(`${id} has a line to ${end.rightAscension}, ${end.declination}, but no star`)
  }
  return index
}

type Position = Pick<Star, 'rightAscension' | 'declination'>

function toEquatorial([longitude = NaN, declination = NaN]: number[]): Position {
  return { rightAscension: longitude < 0 ? longitude + 360 : longitude, declination }
}

function apart(a: Position, b: Position): number {
  // Quicker than working out the angle, for the many that are nowhere near.
  if (Math.abs(a.declination - b.declination) > COMPANION_DISTANCE) return Infinity
  return angleBetween(toDirection(a), toDirection(b))
}

const toDirection = ({ rightAscension, declination }: Position) => ({
  azimuth: rightAscension,
  elevation: declination,
})
