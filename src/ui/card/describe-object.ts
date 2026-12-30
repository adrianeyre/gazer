import { nearestCompassPoint } from '../../astro/compass.ts'
import { KM_PER_NM } from '../../astro/great-circle.ts'
import { moonLitFraction } from '../../astro/moon.ts'
import { distanceFromEarthKm, distanceFromSunKm, type SolarBody } from '../../astro/orbits.ts'
import type { Place } from '../../astro/place.ts'
import {
  bodyRiseSet,
  constellationAt,
  moonPhaseName,
  starRiseSet,
  type RiseSet,
} from '../../astro/rise-set.ts'
import type { SkyDirection } from '../../astro/sky-position.ts'
import { bodyMagnitude, bodyToSky, moonLitFractionFromEarth } from '../../astro/solar-system.ts'
import { findVisibility, isOverhead, type Visibility } from '../../astro/visibility.ts'
import { findDirection } from '../../data/aircraft/aircraft-track.ts'
import type { Aircraft } from '../../data/aircraft/aircraft.ts'
import type { UsualRoute } from '../../data/aircraft/route.ts'
import { CONSTELLATIONS } from '../../data/catalogs/constellations.ts'
import { NAMED_STARS, starAt } from '../../data/catalogs/stars.ts'
import { isUsableAt } from '../../data/satellites/data-age.ts'
import { timeZoneOf } from '../../data/time-zone.ts'
import { constellationMagnitude } from '../../scene/constellation-lines.ts'
import { isOnGlobe, locateOnGlobe } from '../../scene/globe/globe-objects.ts'
import { locate, nameOf } from '../../scene/locate.ts'
import { placeAircraft } from '../../scene/sky-aircraft.ts'
import { findBodies } from '../../scene/sky-bodies.ts'
import { satelliteVisibility } from '../../scene/sky-satellites.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useRouteStore } from '../../store/route-store.ts'
import { findSatellite, useSatelliteStore } from '../../store/satellite-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { SKY_VIEW_RANGE_KM } from '../../data/aircraft/grid-square.ts'
import { ISS_CATALOGUE_NUMBER } from '../../data/satellites/satellite.ts'
import { RADIUS_KM } from '../../scene/solar/solar-model.ts'
import { isKidMode } from '../../store/settings-store.ts'
import { text } from '../../text/text.ts'
import { kindOfBody } from '../kind-of-body.ts'
import {
  formatDistance,
  formatKmPerHour,
  formatKmPerSecond,
  formatMetres,
  formatRange,
} from '../units.ts'
import { formatMoment } from '../format-time.ts'

/** From end to end. NASA gives 356 feet, or 109 metres to the nearest one. */
const ISS_LENGTH_METRES = 108.5

/** One line of a card. */
export interface Detail {
  label: string
  value: string
}

/** What a card says. Anything unknown is left out, never shown as blank or zero. */
export interface Description {
  title: string
  /** What kind of thing it is, in words. */
  kind: string
  /** Whether it can be seen, or why it is not in the sky. */
  note: string | null
  details: readonly Detail[]
  /** Whether the view can follow it now. */
  canFollow: boolean
  isOverhead: boolean
}

type Key = keyof typeof text.card.labels
type Entry = readonly [key: Key, value: string | null | undefined]

/** Everything Gazer knows, before Kid mode leaves some of it out. */
interface Known {
  kind: string
  note: string | null
  entries: readonly Entry[]
  canFollow?: boolean
  isOverhead?: boolean
}

/** Describes a Sky Object at one time. Without a place, only what is true everywhere is known. */
export function describeObject(object: SkyObject, place: Place | null, time: Date): Description {
  const {
    entries,
    canFollow = false,
    isOverhead: isUp = false,
    ...rest
  } = describe(object, place, time)
  return {
    ...rest,
    title: nameOf(object),
    details: known(entries),
    canFollow: canFollowInView(object, place, time, canFollow),
    isOverhead: isUp,
  }
}

function canFollowInView(object: SkyObject, place: Place | null, time: Date, otherwise: boolean) {
  const { view } = useViewStore.getState()
  // Nothing moves across these, so there is nothing to follow.
  if (view === 'solar' || view === 'detail') return false
  if (view !== 'globe' || !isOnGlobe(object)) return otherwise
  // There, it need not be Overhead.
  return place !== null && !!locateOnGlobe(object, place, time)
}

function describe(object: SkyObject, place: Place | null, time: Date): Known {
  switch (object.kind) {
    case 'aircraft':
      return describeAircraft(object, place, time)
    case 'satellite':
      return describeSatellite(object, place, time)
    case 'body':
      return describeBody(object, place, time)
    case 'earth':
      return {
        kind: text.kinds.planet,
        note: text.card.earth,
        entries: [sizeOf('Earth'), ['fromSun', formatDistance(distanceFromSunKm('Earth', time))]],
      }
    case 'star':
      return describeStar(object, place, time)
    default:
      return describeConstellation(object, place, time)
  }
}

const isGlobeOpen = () => useViewStore.getState().view === 'globe'

const notes = () => (isKidMode() ? text.card.kidNotes : text.card.notes)

type Kind<T extends SkyObject['kind']> = Extract<SkyObject, { kind: T }>

const missingAircraft = (note: string): Known => ({ kind: text.kinds.aircraft, note, entries: [] })

function describeAircraft({ id }: Kind<'aircraft'>, place: Place | null, time: Date): Known {
  if (!place) return missingAircraft(notes().noPlace)
  if (useClockStore.getState().clock.mode !== 'live') return missingAircraft(notes().planesAreLive)
  const track = useAircraftStore.getState().tracks.get(id)
  const found =
    track && placeAircraft(track, place, time.getTime(), isGlobeOpen() ? Infinity : undefined)
  if (!found) {
    return missingAircraft(
      isGlobeOpen() ? notes().planeGone : notes().planeGoneOrFar(formatRange(SKY_VIEW_RANGE_KM)),
    )
  }

  const { aircraft, position } = found
  const isUp = isOverhead(position)
  const direction = findDirection(aircraft)
  const route = aircraft.callsign && useRouteStore.getState().routes.get(aircraft.callsign)
  return {
    kind: text.kinds.aircraft,
    note: isUp ? null : notes().notOverhead,
    entries: [
      ['callsign', aircraft.callsign],
      ['airline', route ? route.airline : null],
      ['route', route ? formatRoute(route) : null],
      ['type', aircraft.typeCode],
      ['registration', aircraft.registration],
      ['altitude', formatAltitude(aircraft)],
      ['speed', formatKnots(aircraft.groundSpeedKnots)],
      ['heading', direction === null ? null : formatBearing(direction)],
      ['distance', formatDistance(position.distanceKm)],
      // Kid mode says the same in words.
      isKidMode()
        ? ['direction', isUp ? formatDirection(position) : null]
        : ['bearing', formatBearing(position.azimuth)],
    ],
    canFollow: isUp,
    isOverhead: isUp,
  }
}

function describeSatellite(
  { catalogueNumber }: Kind<'satellite'>,
  place: Place | null,
  time: Date,
): Known {
  const { satellites } = useSatelliteStore.getState()
  const satellite = satellites.get(catalogueNumber)
  const kind = text.kinds.satellites[satellite?.kind ?? 'otherSatellites']
  const size: Entry[] =
    catalogueNumber === ISS_CATALOGUE_NUMBER
      ? [['size', text.card.end(formatMetres(ISS_LENGTH_METRES))]]
      : []
  const missing = (note: string | null): Known => ({ kind, note, entries: size })
  if (!place) return missing(notes().noPlace)
  if (!satellite) return missing(notes().noSatellite)
  const sighting = findSatellite(catalogueNumber, place, time)
  if (!sighting) {
    // Until the worker answers, there is nothing to say.
    return missing(isUsableAt(satellite.fetchedAt, time.getTime()) ? null : notes().tooFarFromData)
  }

  const { position, heightKm, speedKmS, isSunlit } = sighting
  const isUp = isOverhead(position)
  const sun = bodyToSky('Sun', place, time)
  return {
    kind,
    note: isUp
      ? describeVisibility(satelliteVisibility(satellite, position, isSunlit, sun))
      : notes().notOverhead,
    entries: [
      ...size,
      ['altitude', formatDistance(heightKm)],
      ['speed', formatSatelliteSpeed(speedKmS)],
      ['distance', formatDistance(position.distanceKm)],
      ['direction', isUp ? formatDirection(position) : null],
      ['catalogueNumber', String(catalogueNumber)],
    ],
    canFollow: isUp,
    isOverhead: isUp,
  }
}

function describeBody({ name }: Kind<'body'>, place: Place | null, time: Date): Known {
  const kind = kindOfBody(name)
  const size = sizeOf(name)
  const fromSun: Entry = [
    'fromSun',
    name === 'Sun' || name === 'Moon' ? null : formatDistance(distanceFromSunKm(name, time)),
  ]
  if (!place) {
    return {
      kind,
      note: notes().noPlace,
      entries: [
        ['phase', name === 'Moon' ? formatPhase(time, moonLitFractionFromEarth(time)) : null],
        ['magnitude', name === 'Moon' ? null : formatMagnitude(bodyMagnitude(name, time))],
        size,
        ['distance', formatDistance(distanceFromEarthKm(name, time))],
        fromSun,
      ],
    }
  }

  const bodies = findBodies(place, time)
  const { position, magnitude, visibility } = bodies[name]
  const isUp = isOverhead(position)
  const zone = timeZoneOf(place)
  const riseSet = bodyRiseSet(name, place, time)
  const lit = moonLitFraction(bodies.Moon.position, bodies.Sun.position)
  return {
    kind,
    note: isUp ? describeVisibility(visibility) : describeRise(riseSet, time, zone),
    entries: [
      ['phase', name === 'Moon' ? formatPhase(time, lit) : null],
      ['magnitude', name === 'Moon' ? null : formatMagnitude(magnitude)],
      size,
      ...riseSetEntries(riseSet, time, zone),
      ['distance', formatDistance(position.distanceKm)],
      fromSun,
      ['direction', isUp ? formatDirection(position) : null],
    ],
    isOverhead: isUp,
  }
}

const sizeOf = (name: SolarBody): Entry => [
  'size',
  text.card.across(formatDistance(RADIUS_KM[name] * 2)),
]

function describeStar({ star }: Kind<'star'>, place: Place | null, time: Date): Known {
  const { magnitude, ...position } = starAt(star)
  const always: Entry[] = [
    ['magnitude', formatMagnitude(magnitude)],
    ['constellation', constellationAt(position)],
  ]
  const kind = text.kinds.star
  const direction = place && locate({ kind: 'star', star }, place, time)
  if (!place || !direction) return { kind, note: notes().noPlace, entries: always }
  const { elevation } = direction
  const isUp = isOverhead(direction)
  const zone = timeZoneOf(place)
  const riseSet = starRiseSet(position, place, time)
  const sun = bodyToSky('Sun', place, time)
  const visibility = findVisibility({ kind: 'natural', elevation, magnitude }, sun.elevation)
  return {
    kind,
    note: isUp ? describeVisibility(visibility) : describeRise(riseSet, time, zone),
    entries: [
      ...always,
      ...riseSetEntries(riseSet, time, zone),
      ['direction', isUp ? formatDirection(direction) : null],
    ],
    isOverhead: isUp,
  }
}

function describeConstellation(
  object: Kind<'constellation'>,
  place: Place | null,
  time: Date,
): Known {
  const constellation = CONSTELLATIONS.find(({ id }) => id === object.id)
  const stars = new Set(constellation?.lines.flat())
  // The brightest come first.
  const brightest = NAMED_STARS.find(({ index }) => stars.has(index))
  const always: Entry[] = [['brightestStar', brightest?.name]]
  const kind = text.kinds.constellation
  const direction = place && locate(object, place, time)
  if (!constellation || !place || !direction) {
    return { kind, note: notes().noPlace, entries: always }
  }
  const isUp = isOverhead(direction)
  const visibility = findVisibility(
    {
      kind: 'natural',
      elevation: direction.elevation,
      magnitude: constellationMagnitude(constellation),
    },
    bodyToSky('Sun', place, time).elevation,
  )
  return {
    kind,
    note: isUp ? describeVisibility(visibility) : notes().notOverhead,
    entries: [...always, ['direction', isUp ? formatDirection(direction) : null]],
    isOverhead: isUp,
  }
}

/** Cloud is ignored, so nothing more certain than "should" can be said (ADR-0006). */
function describeVisibility(visibility: Visibility): string {
  if (visibility.isVisible) return notes().visible
  return isKidMode()
    ? notes().hidden(text.notVisibleForKids[visibility.reason])
    : notes().hidden(lowerFirst(text.notVisible[visibility.reason]))
}

function describeRise({ rise, set }: RiseSet, time: Date, zone: string): string {
  // Rise and set times allow for the air, which lifts it into view a few minutes early.
  if (set && (!rise || set < rise)) return notes().onHorizon
  return rise ? notes().rises(formatMoment(rise, time, zone)) : notes().neverRises
}

const riseSetEntries = ({ rise, set }: RiseSet, time: Date, zone: string): Entry[] => [
  ['rises', rise && formatMoment(rise, time, zone)],
  ['sets', set && formatMoment(set, time, zone)],
]

/** Puts what is known into words. Kid mode leaves out whatever has no label of its own there. */
function known(entries: readonly Entry[]): Detail[] {
  const labels: Partial<Record<Key, string>> = isKidMode() ? text.card.kidLabels : text.card.labels
  return entries.flatMap(([key, value]) => {
    const label = labels[key]
    return value && label ? [{ label, value }] : []
  })
}

function formatRoute({ airports }: UsualRoute): string | null {
  const [from, ...others] = airports.map(({ city, code }) =>
    isKidMode() ? city : `${city} (${code})`,
  )
  const to = others.pop()
  return from && to ? text.card.route(from, to, others) : null
}

const METRES_PER_FOOT = 0.3048

function formatAltitude({
  barometricAltitudeFeet,
  geometricAltitudeFeet,
}: Aircraft): string | null {
  // Pilots and flight trackers quote the one by air pressure.
  const feet = barometricAltitudeFeet ?? geometricAltitudeFeet
  return feet === null ? null : formatMetres(feet * METRES_PER_FOOT)
}

const formatKnots = (knots: number | null) =>
  knots === null ? null : formatKmPerHour(knots * KM_PER_NM)

function formatSatelliteSpeed(speedKmS: number): string {
  const perHour = formatKmPerHour(speedKmS * 3600)
  return isKidMode() ? perHour : text.card.satelliteSpeed(formatKmPerSecond(speedKmS), perHour)
}

const formatPhase = (time: Date, lit: number) =>
  isKidMode() ? moonPhaseName(time) : text.card.phase(moonPhaseName(time), Math.round(lit * 100))

const formatMagnitude = (magnitude: number) => magnitude.toFixed(1).replace('-', '−')

function formatBearing(degrees: number): string {
  const rounded = Math.round(degrees) % 360
  return text.card.bearing(rounded, nearestCompassPoint(rounded).name)
}

/** Such as "45° up in the south-east". */
export function formatDirection({ elevation, azimuth }: SkyDirection): string {
  const { name } = nearestCompassPoint(azimuth)
  if (!isKidMode()) return text.card.direction(Math.round(elevation), name)
  const { low, middle, high, top } = text.card.kidDirection
  if (elevation > 80) return top
  return (elevation > 60 ? high : elevation > 25 ? middle : low)(name)
}

const lowerFirst = (words: string) => words.charAt(0).toLowerCase() + words.slice(1)
