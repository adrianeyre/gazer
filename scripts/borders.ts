import {
  CONTINENTS,
  findLandmark,
  LANDS,
  type ContinentId,
  type LandmarkId,
} from '../src/data/landmarks/landmarks.ts'
import { STEPS_PER_DEGREE, type Piece, type Shapes } from '../src/data/landmarks/shape-format.ts'

/*
 * Natural Earth draws who controls the land, but Gazer goes by the United Nations (ADR-0009). So this
 * takes only shapes from Natural Earth, and puts them together again for the lands in `landmarks.ts`.
 */

/** Which land a part of Natural Earth's is, where its own code from ISO 3166 is missing or wrong. */
const LAND_OF: Readonly<Record<string, LandmarkId>> = {
  ATA: 'antarctica',
  ATB: 'antarctica',
  ATP: 'antarctica',
  ATS: 'antarctica',
  // These are given the code of the Country that governs them.
  BAC: 'SH',
  IOD: 'IO',
  SGG: 'GS',
  SGX: 'GS',
  NJM: 'SJ',
  // These have no code.
  CYN: 'northern-cyprus',
  SOL: 'somaliland',
  // The General Assembly's resolution 68/262 counts Crimea as a part of Ukraine.
  RUC: 'UA',
}

/** Lands of Natural Earth's that Gazer has no entry for, and why. */
export const LEFT_OUT: Readonly<Record<string, string>> = {
  KAS: 'The Siachen Glacier has no people but soldiers, and India and Pakistan have not agreed whose it is. The borders round it are dashed.',
  ATC: 'The Ashmore and Cartier Islands are reefs where nobody lives, with no code in ISO 3166, so there is nothing for a card to say.',
}
/*
 * Gibraltar, Bouvet Island and the United States Minor Outlying Islands have codes in ISO 3166, but no
 * shape in Natural Earth's files at 1:50 million, so they are not in the data.
 */

/** Parts in another continent than the rest of their Country. */
const CONTINENT_OF: Readonly<Record<string, ContinentId>> = {
  RUA: 'asia',
  USH: 'oceania',
  ESC: 'africa',
  YES: 'africa',
  CHP: 'oceania',
  CHS: 'oceania',
}

/**
 * The Golan Heights, which Natural Earth puts in Israel. The Security Council's resolution 497 counts
 * them as a part of Syria.
 */
const GOLAN = 'B16'
/** All of Western Sahara. Natural Earth puts the part that Morocco controls in Morocco. */
const WESTERN_SAHARA = 'B19'

/**
 * Borders that are disputed all the way, whatever Natural Earth says of each part: a Territory's with
 * the Country that claims it, and those that are only where the fighting stopped.
 */
const DISPUTED_BORDERS: ReadonlySet<string> = new Set([
  'XK+RS',
  'EH+MA',
  'somaliland+SO',
  'northern-cyprus+CY',
  'IL+PS',
  'IL+SY',
  'KP+KR',
])

/** Where to write the name of each continent. */
const CONTINENT_LABELS: Readonly<Record<ContinentId, readonly [number, number]>> = {
  africa: [20, 6],
  antarctica: [40, -80],
  asia: [90, 45],
  europe: [20, 50],
  'north-america': [-100, 46],
  oceania: [136, -25],
  'south-america': [-59, -12],
}

/** Natural Earth's files, as GeoJSON. */
export interface NaturalEarth {
  subunits: string
  borders: string
  disputedAreas: string
}

/** A point as text, in whole steps. */
type Point = string
/** The pieces of line between two points that a land has round it, each once. */
type Edge = Set<string>

const SEPARATOR = '|'
const pieceOf = (a: Point, b: Point) => (a < b ? a + SEPARATOR + b : b + SEPARATOR + a)
const endsOf = (piece: string): [Point, Point] => {
  const [a = '', b = ''] = piece.split(SEPARATOR)
  return [a, b]
}
const toDegrees = (point: Point) => point.split(',').map((step) => Number(step) / STEPS_PER_DEGREE)

/** What is in just one of two edges, which is the edge of what is in just one of the two lands. */
const differ = (a: Edge, b: Edge): Edge => a.symmetricDifference(b)

interface Part {
  code: string
  land: LandmarkId | null
  continent: ContinentId | null
  edge: Edge
}

/** Turns Natural Earth's shapes into those of Gazer's Landmarks. */
export function convertBorders(files: NaturalEarth): Shapes {
  const units = readFeatures(files.subunits)
  const areas = new Map(
    readFeatures(files.disputedAreas).map(({ properties, geometry }) => [
      String(properties.BRK_A3),
      readEdge(geometry),
    ]),
  )
  const parts = units.map(({ properties, geometry }) => toPart(properties, readEdge(geometry)))
  moveLand(parts, areas)
  const disputedPieces = readDisputed(files.borders)

  /** Which parts are on each side of every piece of line. */
  const sides = new Map<string, number[]>()
  for (const [index, { edge }] of parts.entries()) {
    for (const piece of edge) sides.set(piece, [...(sides.get(piece) ?? []), index])
  }

  const isBorder = (piece: string) => {
    const [a, b] = (sides.get(piece) ?? []).map((index) => parts[index])
    if (!a || !b) return false
    // The line between who controls what shows inside a land too, but not one that is only a region.
    return a.land !== b.land || disputedPieces.has(piece)
  }
  const isDisputed = (piece: string) => {
    const [a, b] = (sides.get(piece) ?? []).map((index) => parts[index]?.land ?? null)
    if (a === undefined || b === undefined) return false
    if (a === null || b === null || disputedPieces.has(piece)) return true
    return DISPUTED_BORDERS.has(`${a}+${b}`) || DISPUTED_BORDERS.has(`${b}+${a}`)
  }

  const looks = new Map(
    [...sides].map(([piece, both]) => [
      piece,
      `${both.join('+')}${isBorder(piece) ? 'b' : ''}${isDisputed(piece) ? 'd' : ''}`,
    ]),
  )
  const chains = joinPieces(looks)
  const lineOf = new Map(
    chains.flatMap(({ points }, line) =>
      points.slice(1).map((point, index) => [pieceOf(points[index] ?? '', point), line] as const),
    ),
  )

  const pieces = parts.flatMap(({ land, continent, edge }): Piece[] =>
    land === null || continent === null
      ? []
      : [
          {
            land,
            continent,
            rings: joinRings(new Set([...edge].map((one) => lineOf.get(one) ?? -1)), chains),
          },
        ],
  )
  const shapes: Shapes = {
    lines: chains.map(({ points }) => points.flatMap(toDegrees)),
    borders: chains.flatMap(({ look }, line) => (/[bd]/.test(look) ? [line] : [])),
    disputed: chains.flatMap(({ look }, line) => (look.includes('d') ? [line] : [])),
    pieces,
    labels: { ...CONTINENT_LABELS, ...findLabels(units, parts) },
  }
  checkAll(shapes)
  return shapes
}

function toPart(properties: Properties, edge: Edge): Part {
  const code = String(properties.SU_A3)
  if (code in LEFT_OUT) return { code, land: null, continent: null, edge }
  const land = LAND_OF[code] ?? String(properties.ISO_A2_EH)
  const landmark = findLandmark(land)
  if (!landmark) throw new Error(`${code} (${String(properties.NAME)}) is not in landmarks.ts`)
  const continent =
    CONTINENT_OF[code] ?? (landmark.kind === 'continent' ? landmark.id : landmark.continent)
  return { code, land, continent, edge }
}

/** Moves the areas that Natural Earth gives to who controls them, and not as the United Nations does. */
function moveLand(parts: Part[], areas: ReadonlyMap<string, Edge>) {
  const find = (code: string) => {
    const part = parts.find((one) => one.code === code)
    if (!part) throw new Error(`Natural Earth has no ${code}`)
    return part
  }
  const area = (code: string) => {
    const edge = areas.get(code)
    if (!edge) throw new Error(`Natural Earth has no disputed area ${code}`)
    return edge
  }
  const israel = find('ISR')
  israel.edge = differ(israel.edge, area(GOLAN))
  parts.push({ code: GOLAN, land: 'SY', continent: 'asia', edge: area(GOLAN) })

  const morocco = find('MAR')
  // The two files differ a little along the border with Mauritania, which Morocco has no part of.
  const west = splitApart(differ(area(WESTERN_SAHARA), find('SAH').edge)).filter(
    (edge) => edge.intersection(morocco.edge).size > 0,
  )
  for (const edge of west) {
    morocco.edge = differ(morocco.edge, edge)
    parts.push({ code: WESTERN_SAHARA, land: 'EH', continent: 'africa', edge })
  }
}

/** The parts of an edge that do not touch each other. */
function splitApart(edge: Edge): Edge[] {
  const near = neighbours(edge)
  const left = new Set(edge)
  const found: Edge[] = []
  for (const first of edge) {
    if (!left.has(first)) continue
    const group: Edge = new Set()
    const waiting = [first]
    for (let piece = waiting.pop(); piece !== undefined; piece = waiting.pop()) {
      if (!left.delete(piece)) continue
      group.add(piece)
      for (const end of endsOf(piece)) waiting.push(...(near.get(end) ?? []))
    }
    found.push(group)
  }
  return found
}

/** The pieces of line that meet at each point. */
function neighbours(pieces: Iterable<string>): Map<Point, string[]> {
  const near = new Map<Point, string[]>()
  for (const piece of pieces) {
    for (const end of endsOf(piece)) {
      const there = near.get(end)
      if (there) there.push(piece)
      else near.set(end, [piece])
    }
  }
  return near
}

interface Chain {
  points: Point[]
  look: string
}

/** Joins pieces that look the same into lines, which end wherever something else meets them. */
function joinPieces(looks: ReadonlyMap<string, string>): Chain[] {
  const near = neighbours(looks.keys())
  const left = new Set(looks.keys())
  const goesOn = (point: Point) => {
    const there = near.get(point) ?? []
    return there.length === 2 && looks.get(there[0] ?? '') === looks.get(there[1] ?? '')
  }
  function follow(from: Point, first: string): Point[] {
    const points = [from]
    let at = from
    for (let piece: string | undefined = first; piece !== undefined && left.delete(piece);) {
      const [a, b] = endsOf(piece)
      at = a === at ? b : a
      points.push(at)
      piece = goesOn(at) ? near.get(at)?.find((one) => left.has(one)) : undefined
    }
    return points
  }
  const chains: Chain[] = []
  // Lines with ends first. What is left goes round and round.
  for (const [point, pieces] of near) {
    if (goesOn(point)) continue
    for (const piece of pieces) {
      if (left.has(piece))
        chains.push({ points: follow(point, piece), look: looks.get(piece) ?? '' })
    }
  }
  for (const [piece, look] of looks) {
    if (left.has(piece)) chains.push({ points: follow(endsOf(piece)[0], piece), look })
  }
  return chains
}

/** Joins the lines round a land into rings. */
function joinRings(lines: ReadonlySet<number>, chains: readonly Chain[]): number[][] {
  const ends = (line: number) => {
    const points = chains[line]?.points ?? []
    return [points[0] ?? '', points.at(-1) ?? ''] as const
  }
  const near = new Map<Point, number[]>()
  for (const line of lines) {
    for (const end of new Set(ends(line))) near.set(end, [...(near.get(end) ?? []), line])
  }
  const left = new Set(lines)
  const rings: number[][] = []
  for (const first of lines) {
    if (!left.delete(first)) continue
    const ring = [first]
    const [start, second] = ends(first)
    let at = second
    while (at !== start) {
      const next = near.get(at)?.find((line) => left.has(line))
      if (next === undefined) throw new Error(`A ring does not close at ${at}`)
      left.delete(next)
      const [from, to] = ends(next)
      ring.push(from === at ? next : ~next)
      at = from === at ? to : from
    }
    rings.push(ring)
  }
  return rings
}

/** Natural Earth's own place for the name of the largest part of each land. */
function findLabels(units: readonly Feature[], parts: readonly Part[]): Shapes['labels'] {
  const best = new Map<LandmarkId, { size: number; at: readonly [number, number] }>()
  for (const [index, { properties }] of units.entries()) {
    const part = parts[index]
    if (!part?.land) continue
    const points = [...part.edge].flatMap(endsOf).map(toDegrees)
    const [west, east] = rangeOf(points.map(([longitude = 0]) => longitude))
    const [south, north] = rangeOf(points.map(([, latitude = 0]) => latitude))
    const size = (east - west) * (north - south)
    const [longitude, latitude] = [Number(properties.LABEL_X), Number(properties.LABEL_Y)]
    // For the smallest, that is beside the land and not on it.
    const isOnIt = longitude >= west && longitude <= east && latitude >= south && latitude <= north
    const at = isOnIt ? [longitude, latitude] : [(west + east) / 2, (south + north) / 2]
    const [x = NaN, y = NaN] = at.map((degrees) => Number(degrees.toFixed(3)))
    if (size > (best.get(part.land)?.size ?? -1)) best.set(part.land, { size, at: [x, y] })
  }
  best.delete('antarctica')
  return Object.fromEntries([...best].map(([land, { at }]) => [land, at]))
}

const rangeOf = (values: readonly number[]): [low: number, high: number] => {
  let [low, high] = [Infinity, -Infinity]
  for (const value of values) {
    low = Math.min(low, value)
    high = Math.max(high, value)
  }
  return [low, high]
}

function checkAll({ pieces, labels }: Shapes) {
  const drawn = new Set(pieces.map(({ land }) => land))
  const missing = LANDS.filter(({ id }) => !drawn.has(id) || !(id in labels))
  if (missing.length > 0) {
    throw new Error(`No shape for ${missing.map(({ name }) => name).join(', ')}`)
  }
  for (const { id } of CONTINENTS) {
    if (!pieces.some(({ continent }) => continent === id)) throw new Error(`Nothing is in ${id}`)
  }
}

type Properties = Readonly<Record<string, unknown>>
interface Feature {
  properties: Properties
  geometry: { type?: string; coordinates?: unknown }
}

function readFeatures(geoJson: string): Feature[] {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- whatever is used is checked
  const { features } = JSON.parse(geoJson) as { features?: Feature[] }
  if (!Array.isArray(features) || features.length === 0) throw new Error('A file has no features')
  return features
}

/** The pieces of line round a shape, without the ends that rounding makes the same. */
function readEdge({ type, coordinates }: Feature['geometry']): Edge {
  const polygons = type === 'Polygon' ? [coordinates] : coordinates
  if ((type !== 'Polygon' && type !== 'MultiPolygon') || !Array.isArray(polygons)) {
    throw new Error(`A land cannot be a ${type}`)
  }
  let edge: Edge = new Set()
  for (const ring of polygons.flat() as unknown[]) edge = differ(edge, new Set(readPieces(ring)))
  return edge
}

function readDisputed(geoJson: string): Set<string> {
  const lines = readFeatures(geoJson)
    .filter(({ properties }) => !String(properties.FEATURECLA).startsWith('International'))
    .flatMap(({ geometry: { type, coordinates } }): unknown[] =>
      type === 'LineString' ? [coordinates] : Array.isArray(coordinates) ? coordinates : [],
    )
  return new Set(lines.flatMap(readPieces))
}

function readPieces(line: unknown): string[] {
  if (!Array.isArray(line)) throw new Error('A line has no points')
  const points = line.map((point: unknown) => {
    const [longitude = NaN, latitude = NaN] = Array.isArray(point) ? point.map(Number) : []
    if (!(Math.abs(longitude) <= 180.01 && Math.abs(latitude) <= 90)) {
      throw new Error(`A point is not on the Earth: ${JSON.stringify(point)}`)
    }
    const inside = Math.min(180, Math.max(-180, longitude))
    return [inside, latitude].map((one) => Math.round(one * STEPS_PER_DEGREE)).join(',')
  })
  return points
    .slice(1)
    .flatMap((point, index) =>
      point === points[index] ? [] : [pieceOf(points[index] ?? '', point)],
    )
}
