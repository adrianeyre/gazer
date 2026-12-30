import {
  jday,
  json2satrec,
  propagate,
  shadowFraction,
  sunPos,
  type OMMJsonObject,
  type SatRec,
} from 'satellite.js'
import type { Place } from '../../astro/place.ts'
import { satelliteToSky, watchFrom, type SkyPosition } from '../../astro/sky-position.ts'
import type { SatelliteGroup } from './celestrak.ts'
import { splitCsvRow } from './csv.ts'
import { isUsableAt } from './data-age.ts'
import { isDefaultGroup, type Download } from './published-copy.ts'
import { findKind, type SatelliteKind } from './satellite-kind.ts'
import { writeSighting, NUMBERS_EACH } from './sightings.ts'

export const ISS_CATALOGUE_NUMBER = 25544

/** The space stations in orbit, by catalogue number, with the names people know them by. */
const SPACE_STATIONS = new Map([
  [ISS_CATALOGUE_NUMBER, 'ISS'],
  [48274, 'Tiangong'],
])

/** How many satellites the worker finds in one go, so that a slow phone takes under 8 ms (PRD 6.6). */
export const SLICE_SIZE = 2000

/**
 * How much of the Sun the Earth may hide before a satellite counts as in its shadow. At the edge of
 * the shadow, it goes by whether most of the Sun shows.
 */
export const SUNLIT_BELOW = 0.5

/** The shape of an orbit, for people to read. */
export interface OrbitSummary {
  /** How far it leans from the equator, in degrees. Over 90, it goes round against the Earth's turn. */
  tiltDegrees: number
  periodMinutes: number
  /** Above the equator, in kilometres. */
  lowestKm: number
  highestKm: number
  /** When it was launched, if that is known. */
  launchYear: number | null
}

export interface Satellite {
  name: string
  catalogueNumber: number
  launchYear: number | null
  /** The orbit, in the form satellite.js works from. */
  orbit: SatRec
}

/** What is known about a satellite, apart from its orbit. */
export interface SatelliteInfo {
  name: string
  catalogueNumber: number
  kind: SatelliteKind
  /** Whether it is a space station or on the Bright List, as only those can be marked Visible. */
  isBright: boolean
  /** When its orbit came from CelesTrak. */
  fetchedAt: number
  path: OrbitSummary
}

export interface ListedSatellite extends Omit<SatelliteInfo, 'path'>, Satellite {
  /** Whether it is in a group that loads without being asked for. */
  isDefault: boolean
}

/** Reads CelesTrak's CSV. `checkCsv` has already refused any malformed row. */
export function readSatellites(csv: string): Satellite[] {
  const [header = '', ...rows] = csv.trimEnd().split(/\r?\n/)
  const columns = splitCsvRow(header)
  return rows.flatMap((row) => {
    const values = splitCsvRow(row)
    // The columns have the names that satellite.js expects.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const elements = Object.fromEntries(
      columns.map((column, index) => [column, values[index] ?? '']),
    ) as unknown as OMMJsonObject
    try {
      return [
        {
          name: elements.OBJECT_NAME,
          catalogueNumber: Number(elements.NORAD_CAT_ID),
          launchYear: readLaunchYear(elements.OBJECT_ID),
          orbit: json2satrec(elements),
        },
      ]
    } catch {
      return [] // One impossible orbit must not lose the others.
    }
  })
}

/** Its international designator starts with the year, as in "1998-067A". */
function readLaunchYear(designator: string | undefined): number | null {
  const year = Number(designator?.match(/^(\d{4})-/)?.[1])
  return year >= 1957 ? year : null
}

const EARTH_RADIUS_KM = 6378.137
const EARTH_PULL = 398_600.4418

export function summariseOrbit({ orbit, launchYear }: Satellite): OrbitSummary {
  const periodMinutes = (2 * Math.PI) / orbit.no
  // Kepler's third law gives the size of the orbit from how long it takes.
  const halfLength = Math.cbrt(EARTH_PULL * ((periodMinutes * 60) / (2 * Math.PI)) ** 2)
  return {
    tiltDegrees: (orbit.inclo * 180) / Math.PI,
    periodMinutes,
    lowestKm: halfLength * (1 - orbit.ecco) - EARTH_RADIUS_KM,
    highestKm: halfLength * (1 + orbit.ecco) - EARTH_RADIUS_KM,
    launchYear,
  }
}

/** A download, and which of CelesTrak's groups it is. */
export type GroupDownload = Download & { group: SatelliteGroup }

/**
 * Lists the satellites in several groups. One in more than one group is listed once, with its newest
 * orbit. Whatever is docked to a space station is part of it, so it is left out.
 */
export function listSatellites(downloads: readonly GroupDownload[]): ListedSatellite[] {
  const listed = new Map<number, ListedSatellite>()
  /** What the newer downloads say is docked. An older one may be from before it was. */
  const docked = new Set<number>()
  const bright = new Set<number>(SPACE_STATIONS.keys())
  const byDefault = new Set<number>(SPACE_STATIONS.keys())
  for (const { csv, group, fetchedAt } of downloads.toSorted((a, b) => b.fetchedAt - a.fetchedAt)) {
    const satellites = readSatellites(csv)
    const isDocked = findDocked(satellites)
    for (const satellite of satellites) {
      const { catalogueNumber } = satellite
      if (group === 'visual') bright.add(catalogueNumber)
      if (isDefaultGroup(group)) byDefault.add(catalogueNumber)
      if (listed.has(catalogueNumber) || docked.has(catalogueNumber)) continue
      if (isDocked(satellite)) {
        docked.add(catalogueNumber)
        continue
      }
      const stationName = SPACE_STATIONS.get(catalogueNumber)
      listed.set(catalogueNumber, {
        ...satellite,
        name: stationName ?? satellite.name,
        kind: stationName === undefined ? findKind(satellite.name) : 'spaceStations',
        isBright: false,
        isDefault: false,
        fetchedAt,
      })
    }
  }
  return [...listed.values()].map((satellite) => ({
    ...satellite,
    isBright: bright.has(satellite.catalogueNumber),
    isDefault: byDefault.has(satellite.catalogueNumber),
  }))
}

/**
 * Splits the satellites into parts that the worker can each finish quickly. The default satellites
 * are the first part, however many there are. In that part, the space stations come last, with the
 * ISS after the others, so that they are drawn on top.
 */
export function toSlices(satellites: readonly ListedSatellite[]): ListedSatellite[][] {
  const stations = [...SPACE_STATIONS.keys()].toReversed()
  const rank = ({ catalogueNumber }: Satellite) => stations.indexOf(catalogueNumber)
  const first = satellites.filter(({ isDefault }) => isDefault)
  const rest = satellites.filter(({ isDefault }) => !isDefault)
  const slices = [first.toSorted((a, b) => rank(a) - rank(b))]
  for (let start = 0; start < rest.length; start += SLICE_SIZE) {
    slices.push(rest.slice(start, start + SLICE_SIZE))
  }
  return slices
}

/** CelesTrak lists each module and docked ship of a space station too, with exactly its orbit. */
function findDocked(satellites: readonly Satellite[]): (satellite: Satellite) => boolean {
  const isStation = ({ catalogueNumber }: Satellite) => SPACE_STATIONS.has(catalogueNumber)
  const path = ({ orbit }: Satellite) =>
    [orbit.jdsatepoch, orbit.no, orbit.ecco, orbit.nodeo, orbit.mo].join()
  const stationPaths = new Set(satellites.filter(isStation).map(path))
  return (satellite) => !isStation(satellite) && stationPaths.has(path(satellite))
}

/** Works out where a satellite is in the sky, or null if its orbit gives no answer for that time. */
export function findInSky({ orbit }: Satellite, place: Place, time: Date): SkyPosition | null {
  const fromEarthCentre = propagate(orbit, time)
  if (!fromEarthCentre) return null
  return satelliteToSky(fromEarthCentre.position, place, time)
}

/**
 * Works out where each satellite is at one time, in the form that `sightings.ts` describes. There is
 * nothing for any whose orbit gives no answer, or whose data is too far from that time.
 */
export function sightSatellites(
  satellites: readonly (Satellite & Pick<SatelliteInfo, 'fetchedAt'>)[],
  place: Place,
  time: Date,
): Float32Array<ArrayBuffer> {
  const sun = sunPos(jday(time)).rsun
  const { findOffset, findMotion } = watchFrom(place, time)
  const numbers = new Float32Array(satellites.length * NUMBERS_EACH).fill(NaN)
  for (const [index, { orbit, fetchedAt }] of satellites.entries()) {
    const found = isUsableAt(fetchedAt, time.getTime()) ? propagate(orbit, time) : null
    if (!found) continue
    const { position, velocity } = found
    writeSighting(numbers, index, {
      offset: findOffset(position),
      motion: findMotion(position, velocity),
      speedKmS: Math.hypot(velocity.x, velocity.y, velocity.z),
      isSunlit: shadowFraction(sun, position) < SUNLIT_BELOW,
    })
  }
  return numbers
}
