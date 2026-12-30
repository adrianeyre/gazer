import { Vector3, type Camera } from 'three'
import type { City, CityList } from '../../data/cities/cities.ts'
import { overlap, boxAround, type Box } from '../boxes.ts'
import type { Point } from '../pick.ts'
import { fitNames } from '../sky-names.ts'
import { placeToGlobe } from './globe-space.ts'

/** The list is needed, and Cities show, only from lower than this, in the Earth's radius. */
export const CITIES_BELOW = 1.2

/** From this low, every City may show. */
const EVERY_CITY_BELOW = 0.16
/** The smallest City in the list, or near enough. */
const SMALLEST = 15_000
/** How large a City must be from the highest that Cities show. */
const LARGEST_NEEDED = 5_000_000
/** A Capital counts as this many times larger, so that it comes before all but the largest others. */
const CAPITAL_COUNTS = 20

/** How far apart two marks must be, from middle to middle, in pixels. */
const APART = 16
/** Half as wide as a mark is drawn, in pixels. */
export const CITY_RADIUS = 4
export const CAPITAL_RADIUS = 7

/** The most to mark at once. */
export const MOST_CITIES = 150
/** The most names there can be at once, for the layer that holds them. */
export const MOST_CITY_NAMES = 90
/** How far a finger may be from the edge of a mark for the tap to mean it, in pixels. */
const BESIDE_MARK = 8

/** How important a City is on the map. */
const weigh = ({ population, isCapital }: City) =>
  (population ?? 0) * (isCapital ? CAPITAL_COUNTS : 1)

/** How many people a City needs to show from a height, unless it is a Capital. */
export function populationNeeded(altitude: number): number {
  if (altitude <= EVERY_CITY_BELOW) return 0
  const amount = Math.log(altitude / EVERY_CITY_BELOW) / Math.log(CITIES_BELOW / EVERY_CITY_BELOW)
  return SMALLEST * (LARGEST_NEEDED / SMALLEST) ** Math.min(1, amount)
}

/** The Cities, the most important first, and where each is in the scene. */
export interface CityMap {
  cities: readonly City[]
  /** Three numbers for each, which is quicker to go through than an object for each. */
  points: Float32Array
}

export function mapCities(list: CityList): CityMap {
  const cities = list.map(({ city }) => city).toSorted((a, b) => weigh(b) - weigh(a))
  const points = new Float32Array(cities.length * 3)
  // On the ground, or the mark would stand away from the map when seen from the side.
  cities.forEach((city, index) => placeToGlobe({ ...city, heightKm: 0 }).toArray(points, index * 3))
  return { cities, points }
}

export interface ShownCity {
  city: City
  /** Where it is in the scene. */
  ground: Vector3
  /** Where it is on the screen. */
  at: Point
  radius: number
}

export interface CityView {
  altitude: number
  camera: Camera
  size: { width: number; height: number }
  /** Parts of the screen to keep clear, such as the Observer's mark. */
  taken: readonly Box[]
  /** The most to show. */
  most: number
  /** The GeoNames number of the City that is picked out. It shows whatever its size. */
  chosen: number | null
}

/**
 * The Cities to mark, the most important first: those that are in view, large enough for the height,
 * and with room around them. It runs for every frame, with 32,000 Cities, so it makes no objects for
 * those that do not show.
 */
export function findShownCities({ cities, points }: CityMap, view: CityView): ShownCity[] {
  const { altitude, camera, size, taken, most, chosen } = view
  if (altitude > CITIES_BELOW && chosen === null) return []
  const needed = altitude > CITIES_BELOW ? Infinity : populationNeeded(altitude)
  const { x, y, z } = camera.position
  const shown: ShownCity[] = []
  const boxes: Box[] = []

  function consider(index: number, isChosen: boolean) {
    const city = cities[index]
    if (!city) return
    const at = place.fromArray(points, index * 3)
    // On a ball of radius 1, what is this side of the horizon is nearer than it.
    if (at.x * x + at.y * y + at.z * z < 1) return
    at.project(camera)
    if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return
    const point = { x: ((at.x + 1) / 2) * size.width, y: ((1 - at.y) / 2) * size.height }
    const radius = city.isCapital ? CAPITAL_RADIUS : CITY_RADIUS
    const box = boxAround(point.x, point.y, APART / 2, APART / 2)
    const isOver = (other: Box) => overlap(box, other)
    if (!isChosen && (taken.some(isOver) || boxes.some(isOver))) return
    boxes.push(box)
    shown.push({ city, ground: new Vector3().fromArray(points, index * 3), at: point, radius })
  }

  const first = chosen === null ? -1 : cities.findIndex(({ id }) => id === chosen)
  if (first >= 0) consider(first, true)
  for (let index = 0; index < cities.length && shown.length < most; index += 1) {
    const city = cities[index]
    if (index === first || !city) continue
    if (!(city.isCapital && altitude <= CITIES_BELOW) && (city.population ?? 0) < needed) continue
    consider(index, false)
  }
  return shown
}
const place = new Vector3()

/** The boxes that the marks cover, to keep names off them. */
export const markBoxes = (shown: readonly ShownCity[]): Box[] =>
  shown.map(({ at, radius }) => boxAround(at.x, at.y, radius, radius))

/**
 * Where to write each City's name, or null where there is no room. `sizes` are half the width and the
 * height of each of the first few, which are those to name. A City gets its mark even if its name does not fit.
 */
export function placeCityNames(
  shown: readonly ShownCity[],
  sizes: readonly { across: number; up: number }[],
  taken: readonly Box[],
  { width, height }: { width: number; height: number },
): (Box | null)[] {
  const places = sizes.map(({ across, up }, index) => {
    const one = shown[index]
    if (!one) return []
    const { x, y } = one.at
    const { radius } = one
    const away = radius + 2
    return [
      boxAround(x + away + across, y, across, up),
      boxAround(x - away - across, y, across, up),
      boxAround(x, y - away - up, across, up),
      boxAround(x, y + away + up, across, up),
    ].filter((box) => box.left >= 0 && box.top >= 0 && box.right <= width && box.bottom <= height)
  })
  return fitNames(places, [...taken, ...markBoxes(shown)])
}

/** The marked City that a tap means, or null. The nearest wins. `reach` is longer for the keyboard. */
export function findCityUnder(shown: readonly ShownCity[], tap: Point, reach = 0): City | null {
  let nearest: City | null = null
  let least = Infinity
  for (const { city, at, radius } of shown) {
    const away = Math.hypot(at.x - tap.x, at.y - tap.y)
    if (away > Math.max(reach, radius + BESIDE_MARK) || away >= least) continue
    least = away
    nearest = city
  }
  return nearest
}
