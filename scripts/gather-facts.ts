// Gathers the facts that the cards of Landmarks show. It asks Wikidata, keeps its answers in
// scripts/wikidata-facts.json, puts the facts from scripts/facts-by-hand.ts over them, and writes what
// the site loads. With --offline it uses the answers from last time, for after a change by hand.
import { readFileSync, writeFileSync } from 'node:fs'
import type { ContinentFacts, LandFacts } from '../src/data/landmarks/facts.ts'
import { CONTINENTS, LANDS, type LandmarkId } from '../src/data/landmarks/landmarks.ts'
import { unpackShapes, type Shapes } from '../src/data/landmarks/shape-format.ts'
import {
  CAPITAL_GEONAMES,
  CAPITAL_ZONES,
  CONTINENTS_BY_HAND,
  LANDS_BY_HAND,
  NEIGHBOURS_BY_HAND,
  TIME_ZONES_BY_HAND,
} from './facts-by-hand.ts'
import {
  correct,
  differentZones,
  pairNeighbours,
  pickFacts,
  type Gathered,
  type Row,
  type Statements,
} from './facts.ts'

const OUTPUT = 'src/data/landmarks/facts.json'
const KEPT = 'scripts/wikidata-facts.json'
/** Which item in Wikidata is about each land. */
const ITEMS = 'scripts/wikidata-ids.json'
const SHAPES = 'src/data/landmarks/shapes.bin'
const WIKIDATA = 'https://query.wikidata.org/sparql'

const label = (of: string) =>
  `${of} rdfs:label ?label FILTER(lang(?label) = "en") OPTIONAL { ?s pq:P582 ?end }`

/** What to ask for each fact: the property, and how to read its value. */
const QUESTIONS: Record<keyof Statements, string> = {
  population: '?land p:P1082 ?s . ?s ps:P1082 ?value . OPTIONAL { ?s pq:P585 ?time }',
  area: '?land p:P2046 ?s . ?s psn:P2046/wikibase:quantityAmount ?value . OPTIONAL { ?s pq:P518 ?part }',
  capital: `?land p:P36 ?s . ?s ps:P36 ?value . ${label('?value')} OPTIONAL { ?value wdt:P1566 ?more }`,
  language: `?land p:P37 ?s . ?s ps:P37 ?value . ${label('?value')}`,
  currency: `?land p:P38 ?s . ?s ps:P38 ?value . ${label('?value')} OPTIONAL { ?value wdt:P498 ?more }`,
  highest: `?land p:P610 ?s . ?s ps:P610 ?value . ${label('?value')} OPTIONAL { ?value p:P2044/psn:P2044/wikibase:quantityAmount ?more }`,
}

type Binding = Record<string, { value: string } | undefined>

type Kept = Record<LandmarkId, Partial<Gathered>>

const FACTS = ['population', 'area', 'capital', 'language', 'currency', 'highest'] as const

async function ask(question: string, items: Map<string, LandmarkId>): Promise<Row[]> {
  const values = [...items.keys()].map((item) => `wd:${item}`).join(' ')
  const query = `SELECT * WHERE { VALUES ?land { ${values} } ${question} . ?s wikibase:rank ?rank FILTER(?rank != wikibase:DeprecatedRank) }`
  const response = await fetch(WIKIDATA, {
    method: 'POST',
    headers: { Accept: 'application/sparql-results+json', 'User-Agent': 'gazer-build-script/1.0' },
    body: new URLSearchParams({ query }),
  })
  if (!response.ok) throw new Error(`Wikidata gave HTTP ${response.status}`)
  const { results }: { results: { bindings: Binding[] } } = JSON.parse(await response.text())
  return results.bindings.map(({ land, rank, value, label: name, time, end, part, more }) => ({
    land: items.get(land!.value.split('/').at(-1)!)!,
    rank: rank!.value.split('#').at(-1)!,
    value: value!.value,
    ...(name && { label: name.value }),
    ...(time && { time: time.value }),
    ...(end && { end: end.value }),
    ...(part && { part: part.value }),
    ...(more && { more: more.value }),
  }))
}

async function askWikidata(): Promise<Kept> {
  const ids: Record<LandmarkId, string> = JSON.parse(readFileSync(ITEMS, 'utf8'))
  const items = new Map(Object.entries(ids).map(([land, item]) => [item, land]))
  const answers: Statements = {
    population: [],
    area: [],
    capital: [],
    language: [],
    currency: [],
    highest: [],
  }
  for (const fact of FACTS)
    // One at a time, as Wikidata asks of scripts.
    // oxlint-disable-next-line no-await-in-loop
    answers[fact] = await ask(QUESTIONS[fact], items)
  const about = (land: LandmarkId): Statements => {
    const mine = { ...answers }
    for (const fact of FACTS) mine[fact] = answers[fact].filter((row) => row.land === land)
    return mine
  }
  return Object.fromEntries(LANDS.map(({ id }) => [id, pickFacts(about(id))]))
}

/** The pairs of lands that share a line of border. */
function* sharedBorders({ pieces }: Shapes): Generator<[LandmarkId, LandmarkId]> {
  const owners = new Map<number, Set<LandmarkId>>()
  for (const { land, rings } of pieces)
    for (const way of rings.flat()) {
      const line = way < 0 ? ~way : way
      owners.set(line, (owners.get(line) ?? new Set()).add(land))
    }
  for (const [a, b] of owners.values().map((lands) => [...lands]))
    if (a !== undefined && b !== undefined) yield [a, b]
}

function zonesOf(land: LandmarkId): string[] {
  const byHand = TIME_ZONES_BY_HAND[land]?.value
  if (byHand) return byHand
  const locale = new Intl.Locale(`und-${land}`) as Intl.Locale & {
    getTimeZones?: () => string[] | undefined
  }
  const all = locale.getTimeZones?.() ?? []
  const zones = differentZones(all, CAPITAL_ZONES[land], new Date().getUTCFullYear())
  if (zones.length > 1 && CAPITAL_ZONES[land] === undefined)
    throw new Error(`${land} has several time zones (${zones.join(', ')}): say its Capital's`)
  return zones
}

const offline = process.argv.includes('--offline')
if (!offline) writeFileSync(KEPT, `${JSON.stringify(await askWikidata(), null, 2)}\n`)
const gathered: Kept = JSON.parse(readFileSync(KEPT, 'utf8'))

const neighbours = pairNeighbours([
  ...sharedBorders(unpackShapes(new Uint8Array(readFileSync(SHAPES)).buffer)),
  ...NEIGHBOURS_BY_HAND.map(({ value }) => value),
])

const lands = LANDS.map(({ id }): [LandmarkId, LandFacts] => {
  const facts = correct(gathered[id] ?? {}, LANDS_BY_HAND[id] ?? {})
  if (facts.areaKm2 === undefined) throw new Error(`No area for ${id}`)
  const geonameId = CAPITAL_GEONAMES[id]
  if (geonameId !== undefined && facts.capitals?.[0])
    facts.capitals = [{ ...facts.capitals[0], geonameId }, ...facts.capitals.slice(1)]
  const { capitals, population, areaKm2, languages, currencies, highest } = facts
  return [
    id,
    {
      ...(capitals && { capitals }),
      ...(population && { population }),
      areaKm2,
      ...(languages && { languages }),
      ...(currencies && { currencies }),
      timeZones: zonesOf(id),
      ...(highest && { highest }),
      neighbours: [...(neighbours.get(id) ?? [])].toSorted(),
    },
  ]
})

const continents = CONTINENTS.map(({ id }): [string, ContinentFacts] => {
  const { areaKm2, population, highest, longestRiver } = CONTINENTS_BY_HAND[id]
  return [
    id,
    {
      areaKm2: areaKm2.value,
      ...(population && { population: population.value }),
      highest: highest.value,
      ...(longestRiver && { longestRiver: longestRiver.value }),
    },
  ]
})

// One land to a line, so that a change is easy to review.
const lines = (of: [string, object][]) =>
  of
    .map(([id, one]) => `    ${JSON.stringify(id)}: ${JSON.stringify(one).replaceAll("'", '’')}`)
    .join(',\n')
writeFileSync(
  OUTPUT,
  `{\n  "continents": {\n${lines(continents)}\n  },\n  "lands": {\n${lines(lands)}\n  }\n}\n`,
)
console.log(`${OUTPUT}: ${lands.length} lands`)
