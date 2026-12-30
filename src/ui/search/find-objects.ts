import { BODIES } from '../../astro/solar-system.ts'
import type { AircraftTracks } from '../../data/aircraft/aircraft-track.ts'
import { CONSTELLATIONS } from '../../data/catalogs/constellations.ts'
import { NAMED_STARS } from '../../data/catalogs/stars.ts'
import { normaliseName } from '../../data/cities/normalise-name.ts'
import type { SatelliteInfo } from '../../data/satellites/satellite.ts'
import { nameAircraft, toSkyObject } from '../../scene/sky-aircraft.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { kindOfBody } from '../kind-of-body.ts'
import { text } from '../../text/text.ts'

interface Named {
  object: SkyObject
  name: string
  /** What kind of thing it is, in words. */
  kind: string
  /** Whatever else people call it. */
  otherNames?: readonly string[]
  /** A satellite's catalogue number, which finds it only when it is typed in full. */
  number?: string
}

/** A Sky Object that can be searched for. */
export interface Findable extends Named {
  /** Its names, ready to compare. Doing this once keeps typing quick with 17,000 satellites. */
  texts: readonly { words: string; joined: string }[]
}

const toFindable = (one: Named): Findable => ({
  ...one,
  texts: [one.name, ...(one.otherNames ?? [])].map(toText),
})

/** The words of a name, and the same with nothing between them. */
function toText(name: string) {
  const words = normaliseName(name)
  return { words, joined: words.replaceAll(' ', '') }
}

const FIXED: readonly Findable[] = [
  ...BODIES.map((name): Named => {
    const kind = kindOfBody(name)
    return { object: { kind: 'body', name }, name: text.bodies[name], kind }
  }),
  { object: { kind: 'earth' as const }, name: text.bodies.Earth, kind: text.kinds.planet },
  ...CONSTELLATIONS.map(({ id, name }): Named => ({
    object: { kind: 'constellation', id },
    name,
    kind: text.kinds.constellation,
  })),
  ...NAMED_STARS.map(({ name, index }): Named => ({
    object: { kind: 'star', star: index },
    name,
    kind: text.kinds.star,
  })),
].map(toFindable)

/** CelesTrak's names are short. These are the ones people are likely to type instead. */
const SATELLITE_NAMES: Partial<Record<number, readonly string[]>> = {
  25544: ['International Space Station', 'Space Station', 'Zarya'],
  48274: ['Chinese Space Station', 'CSS', 'Tianhe'],
  20580: ['Hubble Space Telescope'],
}

/** Everything that can be searched for. Nothing is downloaded for it, or sent anywhere. */
export function listFindable(
  satellites: ReadonlyMap<number, SatelliteInfo>,
  /** None while the clock is Scrubbed, as aircraft are hidden then. */
  tracks: AircraftTracks,
): Findable[] {
  return [
    ...FIXED,
    ...listSatellites(satellites),
    ...[...tracks.values()].map(({ aircraft }): Findable => {
      const { registration } = aircraft
      return toFindable({
        object: toSkyObject(aircraft),
        name: nameAircraft(aircraft),
        kind: text.kinds.aircraft,
        ...(registration && { otherNames: [registration] }),
      })
    }),
  ]
}

/** The satellites change far less often than the aircraft, so the last list is kept for the next. */
const lists = new WeakMap<ReadonlyMap<number, SatelliteInfo>, Findable[]>()

function listSatellites(satellites: ReadonlyMap<number, SatelliteInfo>): Findable[] {
  const known = lists.get(satellites)
  if (known) return known
  const list = [...satellites.values()].map(({ catalogueNumber, name, kind }): Findable => {
    const otherNames = SATELLITE_NAMES[catalogueNumber]
    return toFindable({
      object: { kind: 'satellite', catalogueNumber },
      name,
      kind: text.kinds.satellites[kind],
      number: String(catalogueNumber),
      ...(otherNames && { otherNames }),
    })
  })
  lists.set(satellites, list)
  return list
}

/** Finds Sky Objects by name, the best match first. With nothing typed, there are none. */
export const findObjects = (all: readonly Findable[], query: string): Findable[] =>
  rankObjects(all, query).map(({ one }) => one)

/** The same, with how well each matches: 0 is best. */
export function rankObjects(
  all: readonly Findable[],
  query: string,
): { one: Findable; rank: number }[] {
  const wanted = toText(query)
  if (wanted.words === '') return []
  return all
    .map((one) => {
      const ranks = one.texts.map((its) => rank(its, wanted))
      return { one, rank: one.number === wanted.joined ? 0 : Math.min(...ranks) }
    })
    .filter((found) => found.rank < Infinity)
    .toSorted((a, b) => a.rank - b.rank)
}

type Text = Findable['texts'][number]

/** Lower is better, and Infinity is no match. */
function rank({ words, joined }: Text, wanted: Text): number {
  // "BAW 123" is the same callsign as "BAW123", and "Starlink 1" the same name as "STARLINK-1".
  if (joined === wanted.joined) return 0
  if (joined.startsWith(wanted.joined)) return 1
  // At the start of any word.
  if (` ${words}`.includes(` ${wanted.words}`)) return 2
  return joined.includes(wanted.joined) ? 3 : Infinity
}
