import type { LandFacts } from '../src/data/landmarks/facts.ts'
import type { LandmarkId } from '../src/data/landmarks/landmarks.ts'

/** Where a fact that was put right by hand comes from. */
export interface Source {
  name: string
  url: string
}

export interface ByHand<T> {
  value: T
  source: Source
}

/** What Wikidata, or a person, knows of a land. Neighbours come from the shapes and time zones from CLDR. */
export type Gathered = Omit<LandFacts, 'neighbours' | 'timeZones'>
export type Corrections = { [Fact in keyof Gathered]?: ByHand<Gathered[Fact] | null> }

/** One statement in Wikidata, as the query gives it. */
export interface Row {
  land: LandmarkId
  /** Preferred, normal or deprecated. */
  rank: string
  value: string
  label?: string
  /** When a population was counted. */
  time?: string
  /** When it stopped being true. */
  end?: string
  /** If it is about only a part of the land. */
  part?: string
  /** A Capital's number in GeoNames, or a currency's code in ISO 4217, or a mountain's height. */
  more?: string
}

/** Older counts than this are too far from today's population to show. */
const OLDEST_COUNT = 2020

/** Wikidata's names for languages where British English has a plainer one. */
const PLAINER: Record<string, string> = {
  Bangla: 'Bengali',
  Bokmål: 'Norwegian Bokmål',
  'British English': 'English',
  Chewa: 'Chichewa',
  Maldivian: 'Dhivehi',
  'Modern Greek': 'Greek',
  Nynorsk: 'Norwegian Nynorsk',
  Putonghua: 'Mandarin Chinese',
  Sámi: 'Sami',
  'Standard Algerian Berber': 'Tamazight',
  'Standard Chinese': 'Mandarin Chinese',
  'Standard Moroccan Tamazight': 'Tamazight',
}

/** The statements to believe: those that Wikidata prefers, or all if it prefers none. */
function believed(rows: Row[]): Row[] {
  const current = rows.filter((row) => row.end === undefined && row.part === undefined)
  const preferred = current.filter((row) => row.rank === 'PreferredRank')
  return preferred.length > 0 ? preferred : current
}

const unique = <T>(values: T[]): T[] => [...new Set(values)]
const byName = (a: string, b: string) => a.localeCompare(b, 'en-GB')

/** CLDR's names for currencies where the usual English one is different. */
const USUAL: Record<string, string> = {
  BWP: 'Botswana pula',
  GYD: 'Guyanese dollar',
  LAK: 'Lao kip',
  UZS: 'Uzbek som',
}

/** The name of a currency, such as "South African rand", for its code. */
export function nameCurrency(code: string): string {
  const usual = USUAL[code]
  if (usual !== undefined) return usual
  const parts = new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: code,
    currencyDisplay: 'name',
    maximumFractionDigits: 0,
  }).formatToParts(1)
  return (parts.find(({ type }) => type === 'currency')?.value ?? code)
    .replace('&', 'and')
    .replace('St Helena', 'Saint Helena')
}

export type Statements = Record<
  'population' | 'area' | 'capital' | 'language' | 'currency' | 'highest',
  Row[]
>

/** What Wikidata says of one land. A fact it does not have, or that is unclear, is left out. */
export function pickFacts(statements: Statements): Partial<Gathered> {
  const facts: Partial<Gathered> = {}
  const counts = believed(statements.population)
    .filter((row) => Number(row.time?.slice(0, 4)) >= OLDEST_COUNT)
    .toSorted(
      (a, b) => (b.time ?? '').localeCompare(a.time ?? '') || a.value.localeCompare(b.value),
    )
  if (counts[0])
    facts.population = {
      count: Math.round(Number(counts[0].value)),
      year: Number(counts[0].time?.slice(0, 4)),
    }

  const [area, ...otherAreas] = unique(
    believed(statements.area).map((row) => Number(row.value) / 1e6),
  )
  if (area !== undefined && otherAreas.length === 0) facts.areaKm2 = Number(area.toPrecision(7))

  const capitals = new Map(
    believed(statements.capital).map((row) => [
      row.label ?? '',
      {
        name: row.label ?? '',
        ...(row.more === undefined ? {} : { geonameId: Number(row.more) }),
      },
    ]),
  )
  if (capitals.size > 0)
    facts.capitals = [...capitals.values()].toSorted((a, b) => byName(a.name, b.name))

  const languages = unique(
    believed(statements.language).map(({ label = '' }) => PLAINER[label] ?? label),
  )
  if (languages.length > 0) facts.languages = languages.toSorted(byName)

  const currencies = believed(statements.currency)
  if (currencies.length > 0 && currencies.every(({ more }) => more?.match(/^[A-Z]{3}$/)))
    facts.currencies = unique(currencies.map(({ more }) => nameCurrency(more!))).toSorted(byName)

  const [highest, ...others] = believed(statements.highest)
  if (highest?.label !== undefined && highest.more !== undefined && others.length === 0)
    facts.highest = { name: highest.label, heightM: Math.round(Number(highest.more)) }
  return facts
}

/** Puts right by hand what was gathered. A fact that is `null` by hand is one the land does not have. */
export function correct(gathered: Partial<Gathered>, corrections: Corrections): Partial<Gathered> {
  const facts: Record<string, unknown> = { ...gathered }
  for (const [fact, correction] of Object.entries(corrections)) {
    if (correction.value === null) delete facts[fact]
    else facts[fact] = correction.value
  }
  return facts
}

/** Both ways round, whichever way each pair was given. */
export function pairNeighbours(pairs: Iterable<readonly [LandmarkId, LandmarkId]>) {
  const neighbours = new Map<LandmarkId, Set<LandmarkId>>()
  const add = (one: LandmarkId, other: LandmarkId) =>
    neighbours.set(one, (neighbours.get(one) ?? new Set()).add(other))
  for (const [a, b] of pairs) {
    if (a === b) continue
    add(a, b)
    add(b, a)
  }
  return neighbours
}

const offsetAt = (zone: string, at: Date) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: zone, timeZoneName: 'longOffset' })
    .formatToParts(at)
    .find(({ type }) => type === 'timeZoneName')?.value

/** One time zone for each different time that a land's clocks show, the Capital's first. */
export function differentZones(zones: string[], capitals: string | undefined, year: number) {
  const seen = new Set<string>()
  const ordered = capitals === undefined ? zones : [capitals, ...zones]
  return ordered.filter((zone) => {
    const clocks = [0, 3, 6, 9].map((month) => offsetAt(zone, new Date(Date.UTC(year, month, 15))))
    const key = clocks.join(' ')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
