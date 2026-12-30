import { KM_PER_AU } from 'astronomy-engine'
import { describe, expect, test } from 'vitest'
import { EARLIEST_TIME, LATEST_TIME } from './clock.ts'
import { toDegrees } from './angles.ts'
import {
  distanceFromEarthKm,
  distanceFromSunKm,
  findNorth,
  findOrbit,
  findSpin,
  positionFromSun,
  type Orbiter,
  type SolarBody,
} from './orbits.ts'
import type { Vector } from './sky-position.ts'

/*
 * NASA JPL Horizons (https://ssd.jpl.nasa.gov/horizons/), read on 2026-12-29: geometric positions from
 * the middle of the Sun, in astronomical units on the axes of the ecliptic and equinox of J2000.
 */
const HORIZONS: Record<string, readonly (readonly [Orbiter, number, number, number])[]> = {
  '1900-01-02T00:00:00Z': [
    ['Mercury', -0.3815412, -0.1870214, 0.0198656],
    ['Venus', 0.7048731, -0.1742052, -0.0430764],
    ['Earth', -0.2140005, 0.9596931, 0.0002121],
    ['Moon', -0.2132357, 0.9573774, 0.000312],
    ['Mars', 0.4492022, -1.3469594, -0.0393067],
    ['Jupiter', -3.0098691, -4.4640634, 0.0856818],
    ['Saturn', -0.3616937, -10.0585781, 0.1913791],
    ['Uranus', -6.4756105, -17.85496, 0.0177106],
    ['Neptune', 1.5117243, 29.8257501, -0.6490457],
  ],
  '2026-12-29T12:00:00Z': [
    ['Mercury', 0.0127546, -0.4611754, -0.038859],
    ['Venus', -0.5283139, 0.4855138, 0.0371559],
    ['Earth', -0.1266269, 0.975196, -0.000059],
    ['Moon', -0.1291186, 0.975567, -0.0001745],
    ['Mars', -0.9981123, 1.3067393, 0.0518576],
    ['Jupiter', -3.9785819, 3.5535706, 0.0742541],
    ['Saturn', 9.1248445, 2.2531397, -0.4024662],
    ['Uranus', 8.6135203, 17.4107974, -0.0470206],
    ['Neptune', 29.8209357, 1.6621514, -0.7214489],
  ],
  '2100-12-30T00:00:00Z': [
    ['Mercury', 0.3595691, -0.09615, -0.0407771],
    ['Venus', -0.3478096, -0.6359613, 0.011178],
    ['Earth', -0.1184443, 0.9763117, -0.0002203],
    ['Moon', -0.1187339, 0.9739176, -0.0004157],
    ['Mars', -0.8811537, -1.2617842, -0.0050109],
    ['Jupiter', -4.3323723, -3.2757489, 0.1105964],
    ['Saturn', -8.4247503, -4.925376, 0.4210138],
    ['Uranus', 18.3416224, 7.8114502, -0.2081935],
    ['Neptune', -29.3545162, 7.1378725, 0.5295578],
  ],
}

const apart = (a: Vector, b: Vector) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const length = ({ x, y, z }: Vector) => Math.hypot(x, y, z)

/** Measured from the Sun, for the Moon too. */
function fromSun(name: Orbiter, time: Date): Vector {
  const { position } = findOrbit(name, time)
  if (name !== 'Moon') return position
  const earth = findOrbit('Earth', time).position
  return { x: earth.x + position.x, y: earth.y + position.y, z: earth.z + position.z }
}

function positionIn(rows: (typeof HORIZONS)[string], name: Orbiter): Vector {
  const [, x = NaN, y = NaN, z = NaN] = rows.find(([one]) => one === name) ?? []
  return { x, y, z }
}

describe.each(Object.entries(HORIZONS))('at %s', (time, rows) => {
  test.each(rows)('%s is where JPL Horizons says', (name, x, y, z) => {
    const expected = { x, y, z }
    // A thousandth of its distance from the Sun looks like a twentieth of a degree from there.
    const error = apart(fromSun(name, new Date(time)), expected) / length(expected)
    expect(error).toBeLessThan(0.001)
  })

  test('the Moon is on the right side of the Earth', () => {
    const [moon, earth] = [positionIn(rows, 'Moon'), positionIn(rows, 'Earth')]
    const expected = { x: moon.x - earth.x, y: moon.y - earth.y, z: moon.z - earth.z }
    const { position } = findOrbit('Moon', new Date(time))
    expect(apart(position, expected) / length(expected)).toBeLessThan(0.01)
  })
})

describe('orbits', () => {
  // The nearest and furthest that each comes, from NASA's planetary fact sheets, in million km.
  test.each([
    ['Mercury', 46, 69.818],
    ['Venus', 107.48, 108.941],
    ['Earth', 147.095, 152.1],
    ['Moon', 0.3633, 0.4055],
    ['Mars', 206.65, 249.261],
    ['Jupiter', 740.595, 816.363],
    ['Saturn', 1357.554, 1506.527],
    ['Uranus', 2732.696, 3001.39],
    ['Neptune', 4471.05, 4558.857],
  ] as const)('%s goes all the way round, and starts and ends where it is', (name, near, far) => {
    const { position, path } = findOrbit(name, new Date('2026-12-29T12:00:00Z'))
    expect(path[0]).toEqual(position)
    expect(path.at(-1)).toEqual(position)
    const distances = path.map((point) => (length(point) * KM_PER_AU) / 1e6)
    // Neighbours pull each orbit a little out of its average shape, and the Moon's the most.
    const allowed = name === 'Moon' ? 0.06 : 0.02
    expect(Math.abs(Math.min(...distances) / near - 1)).toBeLessThan(allowed)
    expect(Math.abs(Math.max(...distances) / far - 1)).toBeLessThan(allowed)
    // No gap is longer than the rest, so it is a whole turn.
    const gaps = path.slice(1).map((point, index) => apart(point, path[index] ?? point))
    expect(Math.max(...gaps)).toBeLessThan(Math.min(...gaps) * 1.4)
  })

  test.each(['Mercury', 'Earth', 'Moon', 'Mars'] as const)(
    '%s stays close to its orbit',
    (name) => {
      const start = new Date('2026-12-29T12:00:00Z')
      const { path } = findOrbit(name, start)
      const later = findOrbit(name, new Date(start.getTime() + 5 * 86_400_000)).position
      const nearest = Math.min(...path.map((point) => apart(point, later)))
      expect(nearest / length(later)).toBeLessThan(0.03)
    },
  )

  test('they work at both ends of the clock', () => {
    for (const time of [EARLIEST_TIME, LATEST_TIME]) {
      const { path } = findOrbit('Neptune', new Date(time))
      expect(path.every((point) => Number.isFinite(length(point)))).toBe(true)
    }
  })
})

test('the distance from the Sun is in kilometres', () => {
  // The Earth was nearest to the Sun, at 147,099,894 km, on 3 January 2026.
  expect(distanceFromSunKm('Earth', new Date('2026-01-03T17:16:00Z')) / 147_099_894).toBeCloseTo(
    1,
    4,
  )
})

test('Saturn leans by 26.7 degrees to its own orbit', () => {
  const time = new Date('2026-12-29T12:00:00Z')
  const north = findNorth('Saturn', time)
  expect(length(north)).toBeCloseTo(1)
  const { path } = findOrbit('Saturn', time)
  // The most that the pole ever leans towards the Sun.
  const leans = path.map((at) => (at.x * north.x + at.y * north.y + at.z * north.z) / length(at))
  expect((Math.asin(Math.max(...leans)) * 180) / Math.PI).toBeCloseTo(26.7, 0)
})

/**
 * JPL Horizons (quantities 14 and 21), read on 2026-12-29: the latitude and longitude in the middle of
 * each face as seen from the Earth at 18:00 UTC that day, with east positive, and how many minutes its
 * light takes. Venus, Uranus and the Moon count to the east there, and the rest to the west.
 */
const FACES: readonly (readonly [SolarBody, number, number, number])[] = [
  ['Moon', 3.7265, 7.4994, 0.0211],
  ['Mercury', -3.6541, -284.7168, 12.005],
  ['Venus', -2.2069, 93.3053, 5.2917],
  ['Mars', 22.9755, -170.7708, 7.7496],
  ['Jupiter', -0.5402, -6.4854, 38.5304],
  ['Saturn', -7.7399, -318.1344, 77.7797],
  ['Uranus', 73.39, 5.4669, 154.8377],
  ['Neptune', -20.0095, -29.251, 249.2401],
]

test.each(FACES)(
  '%s has the right side towards the Earth',
  (name, latitude, longitude, minutes) => {
    const seenAt = new Date('2026-12-29T18:00:00Z')
    // What is seen left it earlier, and Jupiter turns by 23 degrees in that time.
    const leftAt = new Date(seenAt.getTime() - minutes * 60_000)
    const { north, meridian } = findSpin(name, leftAt)
    const [from, to] = [positionFromSun(name, leftAt), positionFromSun('Earth', seenAt)]
    const way = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }
    const east = {
      x: north.y * meridian.z - north.z * meridian.y,
      y: north.z * meridian.x - north.x * meridian.z,
      z: north.x * meridian.y - north.y * meridian.x,
    }
    const along = (axis: Vector) => way.x * axis.x + way.y * axis.y + way.z * axis.z
    const [x, y, z] = [along(meridian), along(east), along(north)]
    const turned = toDegrees(Math.atan2(y, x)) - longitude
    expect(Math.abs(((turned + 540) % 360) - 180)).toBeLessThan(0.7)
    // Horizons allows for the planets being flattened, which moves the latitude by a degree or so.
    expect(Math.abs(toDegrees(Math.atan2(z, Math.hypot(x, y))) - latitude)).toBeLessThan(3)
  },
)

test('distances from the Earth agree with how long light takes', () => {
  const time = new Date('2026-12-29T18:00:00Z')
  for (const [name, , , minutes] of FACES) {
    if (name === 'Earth') continue
    const km = minutes * 60 * 299_792.458
    // They all moved a little while the light was on its way.
    expect(Math.abs(distanceFromEarthKm(name, time) - km) / km).toBeLessThan(0.003)
  }
})
