import { distanceKm, travel } from '../../astro/great-circle.ts'
import type { Position } from '../../astro/place.ts'

export const QUIZ_KINDS = ['find', 'name', 'capitals'] as const
export type QuizKind = (typeof QUIZ_KINDS)[number]

/** Every continent that has Countries. Antarctica has none. */
export const QUIZ_CONTINENTS = [
  'africa',
  'asia',
  'europe',
  'north-america',
  'oceania',
  'south-america',
] as const
export type QuizContinent = (typeof QUIZ_CONTINENTS)[number]

export const QUIZ_AREAS = ['world', ...QUIZ_CONTINENTS] as const
/** What a round is about. */
export type QuizArea = (typeof QUIZ_AREAS)[number]

export const QUESTIONS_IN_ROUND = 10
const ANSWERS_TO_CHOOSE_FROM = 4

/** What the quiz needs to know about a Country. */
export interface QuizCountry extends Position {
  id: string
  name: string
  continent: QuizContinent
  /** Empty if its Capital is disputed. "Capitals" then leaves it out (ADR-0009). */
  capitals: readonly string[]
  /** The names of the Countries it shares a border with on land. */
  neighbours: readonly string[]
  areaKm2: number
}

/** One of the answers to choose from. Each is a different Country, so its identity is the Country's. */
export interface QuizOption {
  id: string
  label: string
}

export interface Question {
  country: QuizCountry
  /** Empty for "Find it", which is answered on the globe. */
  options: readonly QuizOption[]
}

/** Gives a number from 0 up to 1, as `Math.random` does. */
export type Chance = () => number

function pick<T>(from: readonly T[], chance: Chance): T | undefined {
  return from[Math.floor(chance() * from.length)]
}

function shuffle<T>(all: readonly T[], chance: Chance): T[] {
  const left = [...all]
  for (let last = left.length - 1; last > 0; last -= 1) {
    const other = Math.floor(chance() * (last + 1))
    const [a, b] = [left[last], left[other]]
    if (a === undefined || b === undefined) continue
    left[last] = b
    left[other] = a
  }
  return left
}

export const countriesIn = (area: QuizArea, countries: readonly QuizCountry[]) =>
  area === 'world' ? countries : countries.filter(({ continent }) => continent === area)

/** The questions of a round. None is about the same Country as another. */
export function makeRound(
  kind: QuizKind,
  area: QuizArea,
  countries: readonly QuizCountry[],
  chance: Chance = Math.random,
): Question[] {
  const askable = countriesIn(area, countries).filter(
    ({ capitals }) => kind !== 'capitals' || capitals.length > 0,
  )
  return shuffle(askable, chance)
    .slice(0, QUESTIONS_IN_ROUND)
    .map((country) => ({
      country,
      options: kind === 'find' ? [] : makeOptions(kind, country, countries, chance),
    }))
}

/** The right answer among wrong ones, which are from the same continent while there are enough. */
export function makeOptions(
  kind: Exclude<QuizKind, 'find'>,
  country: QuizCountry,
  countries: readonly QuizCountry[],
  chance: Chance,
): QuizOption[] {
  const toOption = (one: QuizCountry): QuizOption => ({
    id: one.id,
    // Each Country is offered once, so two Capitals of one are never together.
    label: kind === 'name' ? one.name : (pick(one.capitals, chance) ?? ''),
  })
  const others = shuffle(
    countries.filter(({ id }) => id !== country.id),
    chance,
  )
  const nearFirst = [
    ...others.filter(({ continent }) => continent === country.continent),
    ...others.filter(({ continent }) => continent !== country.continent),
  ]
  const options = [toOption(country)]
  const labels = new Set([options[0]?.label])
  for (const other of nearFirst) {
    if (options.length === ANSWERS_TO_CHOOSE_FROM) break
    const option = toOption(other)
    if (!option.label || labels.has(option.label)) continue
    labels.add(option.label)
    options.push(option)
  }
  return shuffle(options, chance)
}

/** Words that many names share, so they say little about any one of them. */
const COMMON = new Set(
  'and the republic democratic islands saint united central new north south east west'.split(' '),
)
const wordsOf = (name: string) =>
  name
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter((word) => word.length > 2 && !COMMON.has(word))

/** Such as Congo and Congo, or Niger and Nigeria. */
const isAlike = (a: string, b: string) => a.startsWith(b) || b.startsWith(a)

/** Its neighbours, without any whose name would give its own away, such as the two Koreas. */
export function safeNeighbours({ name, neighbours }: QuizCountry): string[] {
  const own = wordsOf(name)
  return neighbours.filter(
    (other) => !wordsOf(other).some((word) => own.some((one) => isAlike(word, one))),
  )
}

/** How far from the middle of the view the answer to "Find it" is at least, in kilometres. */
export const LEAST_AWAY_KM = 3300
/** How far the view is from the middle of a continent, which keeps most of it in sight. */
const OFF_CENTRE_KM = 3300

/**
 * Where the globe looks as a "Find it" question starts. It is a new place each time, so that neither
 * what is in the middle nor which way the globe turns says anything about the answer.
 */
export function startOver(
  answer: Position,
  area: QuizArea,
  countries: readonly QuizCountry[],
  chance: Chance = Math.random,
): Position {
  const middle = area === 'world' ? null : middleOf(countriesIn(area, countries))
  for (let tries = 0; tries < 50; tries += 1) {
    const at = middle
      ? travel(middle, chance() * 360, OFF_CENTRE_KM)
      : { latitude: chance() * 70 - 30, longitude: chance() * 360 - 180 }
    if (distanceKm(at, answer) >= LEAST_AWAY_KM) return at
  }
  return travel(answer, 90, LEAST_AWAY_KM * 1.01)
}

/** The middle of some positions, on a ball. */
function middleOf(positions: readonly Position[]): Position {
  let [x, y, z] = [0, 0, 0]
  for (const { latitude, longitude } of positions) {
    const [north, east] = [(latitude * Math.PI) / 180, (longitude * Math.PI) / 180]
    x += Math.cos(north) * Math.cos(east)
    y += Math.cos(north) * Math.sin(east)
    z += Math.sin(north)
  }
  return {
    latitude: (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI,
    longitude: (Math.atan2(y, x) * 180) / Math.PI,
  }
}
