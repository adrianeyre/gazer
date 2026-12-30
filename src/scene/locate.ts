import type { Place } from '../astro/place.ts'
import {
  equatorialToSky,
  fromJ2000,
  type Equatorial,
  type SkyDirection,
  type SkyPosition,
} from '../astro/sky-position.ts'
import { constellationAt } from '../astro/rise-set.ts'
import { bodyToSky } from '../astro/solar-system.ts'
import { CONSTELLATIONS } from '../data/catalogs/constellations.ts'
import { NAMED_STARS, starAt } from '../data/catalogs/stars.ts'
import { useAircraftStore } from '../store/aircraft-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { findSatellite, useSatelliteStore } from '../store/satellite-store.ts'
import { placeAircraft } from './sky-aircraft.ts'
import type { SkyObject } from './sky-object.ts'
import { text } from '../text/text.ts'

const STAR_NAMES = new Map(NAMED_STARS.map(({ index, name }) => [index, name]))

/**
 * Where a Sky Object is for the Observer, Overhead or not. Null means that nobody knows, such as for
 * an aircraft while the clock is Scrubbed.
 */
export function locate(
  object: SkyObject,
  place: Place,
  time: Date,
): SkyDirection | SkyPosition | null {
  switch (object.kind) {
    case 'aircraft': {
      if (useClockStore.getState().clock.mode !== 'live') return null
      const track = useAircraftStore.getState().tracks.get(object.id)
      return (track && placeAircraft(track, place, time.getTime())?.position) ?? null
    }
    case 'satellite':
      return findSatellite(object.catalogueNumber, place, time)?.position ?? null
    case 'body':
      return bodyToSky(object.name, place, time)
    case 'earth':
      return null
    case 'star':
      return starToSky(starAt(object.star), place, time)
    default: {
      const labels = CONSTELLATIONS.find(({ id }) => id === object.id)?.labels ?? []
      // Serpens is in two parts, so go by the one that is higher.
      const [highest = null] = labels
        .map((label) => starToSky(label, place, time))
        .toSorted((a, b) => b.elevation - a.elevation)
      return highest
    }
  }
}

/** Finds a star, or anything else that stays among the stars, from its J2000 position. */
export const starToSky = (position: Equatorial, place: Place, time: Date): SkyDirection =>
  equatorialToSky(fromJ2000(position, time), place, time)

/** What to call a Sky Object. */
export function nameOf(object: SkyObject): string {
  switch (object.kind) {
    case 'aircraft':
      return object.name
    case 'body':
      return text.bodies[object.name]
    case 'earth':
      return text.bodies.Earth
    case 'satellite':
      return (
        useSatelliteStore.getState().satellites.get(object.catalogueNumber)?.name ??
        text.card.thisSatellite
      )
    case 'star': {
      const name = STAR_NAMES.get(object.star)
      return name ?? text.card.starIn(constellationAt(starAt(object.star)))
    }
    default:
      return CONSTELLATIONS.find(({ id }) => id === object.id)?.name ?? object.id
  }
}
