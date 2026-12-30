import type { Place } from '../../astro/place.ts'
import type { SkyDirection } from '../../astro/sky-position.ts'
import { BODIES, bodyToSky } from '../../astro/solar-system.ts'
import { findVisibility, isOverhead, type Visibility } from '../../astro/visibility.ts'
import { CONSTELLATIONS } from '../../data/catalogs/constellations.ts'
import { NAMED_STARS, starAt } from '../../data/catalogs/stars.ts'
import { HAS_PLANES } from '../../data/features.ts'
import { constellationMagnitude } from '../../scene/constellation-lines.ts'
import { locate, nameOf, starToSky } from '../../scene/locate.ts'
import { findAircraft, toSkyObject } from '../../scene/sky-aircraft.ts'
import { findBodies } from '../../scene/sky-bodies.ts'
import { keyOf, type SkyObject } from '../../scene/sky-object.ts'
import { findSkySatellites } from '../../scene/sky-satellites.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { isSatelliteShown, isShown, type Layers } from '../../store/layer-store.ts'

export const GROUPS = ['solarSystem', 'aircraft', 'satellites', 'constellations', 'stars'] as const
export type Group = (typeof GROUPS)[number]

/** One Sky Object that is Overhead. */
export interface Listed {
  object: SkyObject
  name: string
  direction: SkyDirection
  /** Null for an aircraft, because nobody can tell. */
  visibility: Visibility | null
  /** How far away an aircraft is. */
  distanceKm?: number
  /** Whether it has set, or gone, since the list was opened. */
  isGone?: boolean
}

export type SkyList = Partial<Record<Group, readonly Listed[]>>

/**
 * Everything that is Overhead and that the filters let through. A group is left out if the filters
 * hide all of it. In each, whatever is Visible comes first, and then what matters most.
 */
export function listOverhead(place: Place, time: Date, layers: Layers): SkyList {
  const sun = bodyToSky('Sun', place, time)
  const natural = (direction: SkyDirection, magnitude: number) =>
    findVisibility({ kind: 'natural', elevation: direction.elevation, magnitude }, sun.elevation)

  const bodies = findBodies(place, time)
  const list: SkyList = {
    solarSystem: visibleFirst(
      BODIES.flatMap((name): Listed[] => {
        const object: SkyObject = { kind: 'body', name }
        const { position, visibility } = bodies[name]
        if (!isShown(object, layers)) return []
        return [{ object, name: nameOf(object), direction: position, visibility }]
      }),
    ),
  }
  if (HAS_PLANES && layers.aircraft) {
    const isLive = useClockStore.getState().clock.mode === 'live'
    const { tracks } = useAircraftStore.getState()
    list.aircraft = (isLive ? findAircraft(tracks, place, time.getTime()) : []).map(
      ({ aircraft, position }) => {
        const object = toSkyObject(aircraft)
        const { distanceKm } = position
        return { object, name: nameOf(object), direction: position, visibility: null, distanceKm }
      },
    )
  }
  if (layers.satellites) {
    list.satellites = visibleFirst(
      findSkySatellites(place, time, sun)
        .filter(({ satellite }) => isSatelliteShown(satellite, layers))
        // The most important come last there.
        .toReversed()
        .map(({ satellite: { catalogueNumber, name }, position, visibility }) => ({
          object: { kind: 'satellite', catalogueNumber },
          name,
          direction: position,
          visibility,
        })),
    )
  }
  const shownConstellations = CONSTELLATIONS.filter(({ id }) =>
    isShown({ kind: 'constellation', id }, layers),
  )
  if (shownConstellations.length > 0) {
    list.constellations = visibleFirst(
      shownConstellations.flatMap((constellation): Listed[] => {
        const object: SkyObject = { kind: 'constellation', id: constellation.id }
        const direction = locate(object, place, time)
        if (!direction) return []
        const visibility = natural(direction, constellationMagnitude(constellation))
        return [{ object, name: constellation.name, direction, visibility }]
      }),
    )
  }
  if (layers.stars) {
    list.stars = visibleFirst(
      // The brightest come first.
      NAMED_STARS.map(({ index, name }) => {
        const star = starAt(index)
        const direction = starToSky(star, place, time)
        const visibility = natural(direction, star.magnitude)
        return { object: { kind: 'star', star: index }, name, direction, visibility }
      }),
    )
  }
  return list
}

function visibleFirst(found: readonly Listed[]): Listed[] {
  const up = found.filter(({ direction }) => isOverhead(direction))
  const isVisible = ({ visibility }: Listed) => visibility?.isVisible === true
  return [...up.filter(isVisible), ...up.filter((one) => !isVisible(one))]
}

/**
 * Brings a list up to date without moving anything that someone may be reading. The first `shown` of
 * each group keep their places, and say so if they have gone. Whatever is new comes after them.
 */
export function updateList(
  before: SkyList,
  now: SkyList,
  shown: Partial<Record<Group, number>>,
): SkyList {
  const groups = GROUPS.flatMap((group): [Group, readonly Listed[]][] => {
    const fresh = now[group]
    if (!fresh) return []
    const byKey = new Map(fresh.map((one) => [keyOf(one.object), one]))
    const kept = (before[group] ?? []).slice(0, shown[group]).map((one) => {
      const key = keyOf(one.object)
      const latest = byKey.get(key)
      byKey.delete(key)
      return latest ?? { ...one, isGone: true }
    })
    return [[group, [...kept, ...byKey.values()]]]
  })
  return Object.fromEntries(groups)
}
