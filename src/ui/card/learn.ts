import { distanceFromEarthKm } from '../../astro/orbits.ts'
import { findShape } from '../../data/aircraft/aircraft-shape.ts'
import { BODY_NUMBERS } from '../../data/catalogs/body-numbers.ts'
import { CONSTELLATIONS } from '../../data/catalogs/constellations.ts'
import {
  starTemperatureK,
  toStarDetails,
  type StarDetailRow,
} from '../../data/catalogs/star-details.ts'
import STAR_DETAILS_FILE from '../../data/catalogs/star-details.json'
import { NAMED_STARS, starAt } from '../../data/catalogs/stars.ts'
import { ISS_CATALOGUE_NUMBER, type OrbitSummary } from '../../data/satellites/satellite.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { isKidMode, useSettingsStore } from '../../store/settings-store.ts'
import { AIRCRAFT_TYPES, FLIGHT_NOTES, SHAPE_NOTES } from '../../text/learn/aircraft.ts'
import type { Article, Source, Topic, Words } from '../../text/learn/article.ts'
import { BODY_ARTICLES } from '../../text/learn/bodies.ts'
import { CONSTELLATION_NOTES } from '../../text/learn/constellations.ts'
import { findSatelliteArticle } from '../../text/learn/satellites.ts'
import { STAR_NOTES } from '../../text/learn/stars.ts'
import { text } from '../../text/text.ts'
import { formatDistance, formatMetres, formatNumber, formatTemperature } from '../units.ts'
import type { Detail } from './describe-object.ts'

/** What to read about something, in the words and units that someone has chosen. */
export interface Lesson {
  /** The first of these is an introduction. In Kid mode, there are only these. */
  paragraphs: readonly string[]
  numbers: readonly Detail[]
  parts: readonly { topic: Topic; title: string; words: string }[]
  sources: readonly Source[]
}

type Key = keyof typeof text.learn.labels
type Entry = readonly [key: Key, value: string | null | undefined]
type Kind<T extends SkyObject['kind']> = Extract<SkyObject, { kind: T }>

// TypeScript reads the file as lists of any length.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
const STAR_DETAILS = STAR_DETAILS_FILE as unknown as readonly StarDetailRow[]

const KM_PER_LIGHT_SECOND = 299_792.458
const METRES_PER_FOOT = 0.3048
/** All 88 constellations together, in square degrees. */
const WHOLE_SKY = 41_253

/** Says what there is to learn about a Sky Object. */
export function teach(object: SkyObject, time: Date): Lesson {
  switch (object.kind) {
    case 'body':
      return teachBody(object.name, time)
    case 'earth':
      return teachBody('Earth', time)
    case 'satellite':
      return teachSatellite(object)
    case 'aircraft':
      return teachAircraft(object)
    case 'star':
      return teachStar(object, time)
    default:
      return teachConstellation(object)
  }
}

const say = (words: Words) =>
  typeof words === 'string' ? words : words[useSettingsStore.getState().units]

function label(entries: readonly Entry[]): Detail[] {
  const labels: Partial<Record<Key, string>> = isKidMode()
    ? text.learn.kidLabels
    : text.learn.labels
  return entries.flatMap(([key, value]) => {
    const name = labels[key]
    return value && name ? [{ label: name, value }] : []
  })
}

function readArticle({ intro, parts, kid, sources }: Article, entries: readonly Entry[]): Lesson {
  const numbers = label(entries)
  if (isKidMode()) return { paragraphs: kid.map(say), numbers, parts: [], sources }
  return {
    paragraphs: [say(intro)],
    numbers,
    parts: parts.map(([topic, words]) => toPart(topic, say(words))),
    sources,
  }
}

const toPart = (topic: Topic, words: string) => ({ topic, title: text.learn.topics[topic], words })

function teachBody(name: keyof typeof BODY_NUMBERS, time: Date): Lesson {
  const numbers = BODY_NUMBERS[name]
  const isSun = name === 'Sun'
  const year = numbers.yearDays === null ? null : formatDays(numbers.yearDays)
  return readArticle(BODY_ARTICLES[name], [
    [isSun ? 'turn' : 'day', formatHours(numbers.dayHours)],
    [name === 'Moon' ? 'month' : 'year', year],
    [isSun ? 'surfaceTemperature' : 'temperature', formatTemperature(numbers.temperatureC)],
    ['gravity', name === 'Earth' ? null : formatGravity(numbers.gravity / 9.8)],
    ['mass', name === 'Earth' ? null : formatEarths(numbers.massEarths)],
    ['tilt', text.learn.degrees(String(numbers.tiltDegrees))],
    ['moons', numbers.moons === null ? null : String(numbers.moons)],
    [
      'light',
      name === 'Earth'
        ? null
        : text.learn.toReachUs(
            formatSeconds(distanceFromEarthKm(name, time) / KM_PER_LIGHT_SECOND),
          ),
    ],
  ])
}

const formatShare = (share: number) => `${formatNumber(share * 100, 2)}%`

const formatGravity = (share: number) =>
  share < 2
    ? text.learn.ofEarths(formatShare(share))
    : text.learn.timesEarths(String(Number(share.toPrecision(2))))

const formatEarths = (earths: number) =>
  earths < 1
    ? text.learn.partOfEarth(`${Number((earths * 100).toPrecision(2))}%`)
    : text.learn.earths(earths < 1000 ? String(earths) : formatNumber(earths))

function formatHours(hours: number): string {
  if (hours < 48) return text.learn.hours(String(hours))
  return text.learn.earthDays(String(Number((hours / 24).toPrecision(3))))
}

const formatDays = (days: number) =>
  days < 1000
    ? text.learn.earthDays(String(Math.round(days * 10) / 10))
    : text.learn.earthYears(String(Number((days / 365.25).toPrecision(3))))

function formatSeconds(seconds: number): string {
  if (seconds < 90) return text.learn.seconds(seconds.toFixed(1))
  const minutes = Math.round(seconds / 60)
  return minutes < 60 ? text.learn.minutes(String(minutes)) : formatMinutes(minutes)
}

function formatMinutes(all: number): string {
  const minutes = Math.round(all)
  if (minutes < 120) return text.learn.minutes(String(minutes))
  return text.learn.hoursAndMinutes(Math.floor(minutes / 60), minutes % 60)
}

function teachSatellite({ catalogueNumber }: Kind<'satellite'>): Lesson {
  const satellite = useSatelliteStore.getState().satellites.get(catalogueNumber)
  const article = findSatelliteArticle(
    satellite?.name ?? (catalogueNumber === ISS_CATALOGUE_NUMBER ? 'ISS' : ''),
    satellite?.kind ?? 'otherSatellites',
  )
  if (!satellite) return readArticle(article, [])
  const { path } = satellite
  const { kid, orbits } = text.learn.satellite
  return readArticle(
    {
      ...article,
      parts: [...article.parts, ['story', orbits[findOrbitKind(path)]]],
      kid: [...article.kid, kid],
    },
    [
      ['launched', path.launchYear === null ? null : String(path.launchYear)],
      ['lap', formatMinutes(path.periodMinutes)],
      ['laps', (1440 / path.periodMinutes).toFixed(1)],
      ['lowest', formatDistance(path.lowestKm)],
      ['highest', formatDistance(path.highestKm)],
      ['orbitTilt', text.learn.degrees(path.tiltDegrees.toFixed(1))],
    ],
  )
}

/** What sort of orbit it is, by the usual limits. */
export function findOrbitKind(path: OrbitSummary): keyof typeof text.learn.satellite.orbits {
  const { lowestKm, highestKm, periodMinutes, tiltDegrees } = path
  if (highestKm - lowestKm > 5000) return 'stretched'
  if (periodMinutes > 1410 && periodMinutes < 1470) return 'still'
  if (highestKm < 2000) return tiltDegrees > 80 && tiltDegrees < 105 ? 'polar' : 'low'
  return highestKm < 30_000 ? 'middle' : 'high'
}

/** Slower than this, in feet a minute, it is as good as level. */
const LEVEL_BELOW = 200
/** Where contrails form, and most airliners cruise. */
const CRUISING_FEET = 28_000

function teachAircraft({ id }: Kind<'aircraft'>): Lesson {
  const aircraft = useAircraftStore.getState().tracks.get(id)?.aircraft
  const type = AIRCRAFT_TYPES.get(aircraft?.typeCode?.toUpperCase() ?? '')
  const shape = SHAPE_NOTES[aircraft ? findShape(aircraft) : 'generic']
  const rate = aircraft?.verticalRateFeetPerMinute ?? null
  const isHigh = (aircraft?.barometricAltitudeFeet ?? 0) > CRUISING_FEET
  const isLevel = rate !== null && Math.abs(rate) < LEVEL_BELOW
  const moving =
    rate === null || isLevel ? null : rate > 0 ? FLIGHT_NOTES.climb : FLIGHT_NOTES.descend
  const now = [moving, isHigh && isLevel && FLIGHT_NOTES.cruise, isHigh && FLIGHT_NOTES.contrail]
  const numbers = label([
    ['model', type?.name],
    ['seats', type && (type.seats === '0' ? text.learn.pilotOnly : text.learn.people(type.seats))],
    ['engines', type && text.learn.engines(type.engines, type.power)],
    ['firstFlight', type && String(type.firstFlight)],
    ['climb', formatClimb(rate)],
  ])
  if (isKidMode()) {
    const paragraphs = isHigh ? [shape.kid, FLIGHT_NOTES.kid] : [shape.kid]
    return { paragraphs, numbers, parts: [], sources: [] }
  }
  const words = now.filter((one) => typeof one === 'string').join(' ')
  return {
    paragraphs: words ? [shape.standard, words] : [shape.standard],
    numbers,
    parts: [],
    sources: [],
  }
}

function formatClimb(rate: number | null): string | null {
  if (rate === null) return null
  if (Math.abs(rate) < LEVEL_BELOW) return text.learn.level
  const amount = formatMetres(Math.abs(rate) * METRES_PER_FOOT)
  return rate > 0 ? text.learn.climbing(amount) : text.learn.descending(amount)
}

const NAMES = new Map(NAMED_STARS.map(({ index, name }) => [index, name]))

function teachStar({ star }: Kind<'star'>, time: Date): Lesson {
  const words = text.learn.star
  const { magnitude, colourIndex } = starAt(star)
  const row = STAR_DETAILS[star]
  const details = row && toStarDetails(row, magnitude)
  const { lightYears = null, spectrum = null, luminosity = null } = details ?? {}
  const size = findStarSize(spectrum)
  const kelvins = starTemperatureK(colourIndex)
  const note = STAR_NOTES[NAMES.get(star) ?? '']
  const far = lightYears === null ? null : formatRoughly(lightYears)
  const numbers = label([
    ['designation', details?.designation],
    ['lightYears', far && text.learn.lightYears(far)],
    ['colour', text.learn.colours[nameColour(kelvins)]],
    ['surfaceTemperature', formatTemperature(Number((kelvins - 273).toPrecision(2)))],
    ['luminosity', luminosity === null ? null : formatSuns(luminosity)],
    ['size', size && text.learn.starSizes[size]],
    ['spectrum', spectrum?.replace(/(?<=\w)(\.\.\.|var|SB|comp).*$/, '').trim()],
  ])
  const { hyg, iauStars } = text.learn.starSources
  const sources = [
    { name: iauStars, url: 'https://www.iau.org/public/themes/naming_stars/' },
    { name: hyg, url: 'https://codeberg.org/astronexus/hyg' },
  ]
  if (isKidMode()) {
    const light = far === null ? [] : [words.kidLight(far)]
    return { paragraphs: [...words.kid, ...light], numbers, parts: [], sources }
  }
  const paragraphs = [
    note,
    lightYears !== null && far !== null && describeLight(lightYears, far, time),
    size && words.sizes[size],
    words.twinkle,
  ].filter((one) => typeof one === 'string')
  return { paragraphs, numbers, parts: [], sources }
}

function describeLight(lightYears: number, far: string, time: Date): string {
  const { light, longAgo } = text.learn.star
  // Further back, nobody knows the distance well enough to give a year.
  if (lightYears > 200) return longAgo(far)
  return light(String(Math.round(time.getUTCFullYear() - lightYears)))
}

/** The distances of far stars are not known to more than two figures. */
const formatRoughly = (amount: number) =>
  amount < 20 ? amount.toFixed(1) : formatNumber(amount, amount < 100 ? undefined : 2)

const formatSuns = (suns: number) =>
  suns < 0.95
    ? text.learn.partOfSun(formatShare(suns))
    : text.learn.suns(suns < 10 ? suns.toFixed(1) : formatNumber(suns, 2))

/** The colour that a surface this hot looks. */
export function nameColour(kelvins: number): keyof typeof text.learn.colours {
  if (kelvins > 10_000) return 'blue'
  if (kelvins > 7500) return 'white'
  if (kelvins > 6000) return 'cream'
  if (kelvins > 5200) return 'yellow'
  return kelvins > 3900 ? 'orange' : 'red'
}

/** The Roman number in a spectral type, such as "K2III", says how far on in its life a star is. */
export function findStarSize(spectrum: string | null): keyof typeof text.learn.starSizes | null {
  const number = spectrum?.match(/^[OBAFGKM][\d.a-z:+/-]*\s*(III|II|IV|I|V)/)?.[1]
  switch (number) {
    case 'I':
      return 'supergiant'
    case 'II':
      return 'brightGiant'
    case 'III':
      return 'giant'
    case 'IV':
      return 'subgiant'
    case 'V':
      return 'dwarf'
    default:
      return null
  }
}

function teachConstellation({ id }: Kind<'constellation'>): Lesson {
  const words = text.learn.constellation
  const constellation = CONSTELLATIONS.find((one) => one.id === id)
  const note = CONSTELLATION_NOTES[id]
  const [middle] = constellation?.labels ?? []
  if (!constellation || !note || !middle) {
    return { paragraphs: [words.what], numbers: [], parts: [], sources: [] }
  }
  const numbers = label([
    ['meaning', note.meaning],
    [
      'area',
      words.area(
        note.area.toLocaleString(text.locale),
        `${((note.area / WHOLE_SKY) * 100).toFixed(1)}%`,
      ),
    ],
    ['best', formatBestMonth(middle.rightAscension)],
    ['stars', String(new Set(constellation.lines.flat()).size)],
  ])
  const { iauConstellations, starTales } = text.learn.starSources
  const sources = [
    { name: iauConstellations, url: 'https://www.iau.org/public/themes/constellations/' },
    { name: starTales, url: 'http://www.ianridpath.com/startales/contents.html' },
  ]
  if (isKidMode()) return { paragraphs: [note.note], numbers, parts: [], sources }
  const { north, south, both } = words.where
  const where = middle.declination > 35 ? north : middle.declination < -35 ? south : both
  return {
    paragraphs: [note.note, words.origins[note.origin], where, words.what],
    numbers,
    parts: [],
    sources,
  }
}

const DAY_MS = 86_400_000
/** On 21 September, what is highest at 9 in the evening is this far round the sky, in degrees. */
const HIGHEST_IN_SEPTEMBER = 315

/** The month in which it is highest at about 9 in the evening, by the Sun. */
export function formatBestMonth(rightAscension: number): string {
  const further = (rightAscension - HIGHEST_IN_SEPTEMBER + 360) % 360
  const day = new Date(Date.UTC(2026, 8, 21) + (further / 360) * 365.25 * DAY_MS)
  return day.toLocaleDateString(text.locale, { month: 'long', timeZone: 'UTC' })
}
