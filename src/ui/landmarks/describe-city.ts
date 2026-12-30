import { isDay } from '../../astro/daylight.ts'
import { distanceKm } from '../../astro/great-circle.ts'
import type { City } from '../../data/cities/cities.ts'
import type { LandmarkFacts, Role } from '../../data/landmarks/facts.ts'
import type { LandmarkId } from '../../data/landmarks/landmarks.ts'
import { deviceTimeZone, timeZoneOf } from '../../data/time-zone.ts'
import type { NamedPlace } from '../../store/observer-store.ts'
import { text } from '../../text/text.ts'
import { formatLocalTime } from '../card/zone-times.ts'
import { formatDistance, formatHeight, formatLarge } from '../units.ts'

const words = text.cityCard
export type CityLabel = keyof typeof words.labels

/** Nearer than this, the Observer is there, in kilometres. */
const THERE = 3

/** What a City's card says, besides its Country. What is not known is left out. */
export function describeCity(
  city: City,
  observer: NamedPlace | null,
  time: Date,
): (readonly [CityLabel, string])[] {
  const { population, heightKm, timeZone } = city
  const light = isDay(city, time) ? words.day : words.night
  const own = observer ? timeZoneOf(observer) : deviceTimeZone()
  const away = observer && distanceKm(observer, city)
  const rows: [CityLabel, string | null][] = [
    ['region', plainRegion(city)],
    ['population', population === null ? null : formatLarge(population)],
    ['height', formatHeight(heightKm * 1000)],
    ['time', words.timeAndLight(formatLocalTime(time, timeZone, own), light)],
    ['distance', away === null ? null : away < THERE ? words.here : formatDistance(away)],
  ]
  return rows.flatMap(([label, value]) => (value ? [[label, value]] : []))
}

/** The list adds where a City is to the region of any that would otherwise look the same. */
const plainRegion = ({ region }: City) =>
  region.replace(/ ?\(\d+(\.\d+)?° [NS], \d+(\.\d+)?° [EW]\)$/, '')

/** A Country or Territory that a City is the Capital of, and what for if that is unusual. */
export interface CapitalOf {
  land: LandmarkId
  role: Role | null
}

/** The Countries and Territories that a City is the Capital of. */
export function findCapitalOf({ lands }: LandmarkFacts, { id }: Pick<City, 'id'>): CapitalOf[] {
  return Object.entries(lands).flatMap(([land, { capitals = [] }]) =>
    capitals
      .filter(({ geonameId, role }) => geonameId === id && role !== 'mainTown')
      .map(({ role = null }) => ({ land, role })),
  )
}
