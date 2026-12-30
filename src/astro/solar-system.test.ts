import { describe, expect, test } from 'vitest'
import { angleBetween } from './sky-position.ts'
import { bodyMagnitude, bodyToSky, sunOverheadAt, type BodyName } from './solar-system.ts'

/*
 * NASA JPL Horizons (https://ssd.jpl.nasa.gov/horizons/), read on 2026-12-29: airless apparent
 * azimuth and elevation from each place, distance in astronomical units, then apparent magnitude.
 */
type Row = readonly [
  BodyName,
  azimuth: number,
  elevation: number,
  distance: number,
  magnitude: number,
]
const HORIZONS: readonly {
  from: string
  place: { latitude: number; longitude: number; heightKm: number }
  time: string
  bodies: readonly Row[]
}[] = [
  {
    from: 'Greenwich at midday',
    place: { latitude: 51.4779, longitude: 0, heightKm: 0 },
    time: '2026-06-21T12:00:00Z',
    bodies: [
      ['Sun', 179.113569, 61.956642, 1.01616513, -26.707],
      ['Moon', 93.796643, 2.138504, 0.00257899, -9.924],
      ['Mercury', 136.648177, 53.704996, 0.73055333, 0.925],
      ['Venus', 117.404635, 44.145466, 1.11375499, -4.025],
      ['Mars', 235.590725, 45.997295, 2.13354945, 1.266],
      ['Jupiter', 130.455067, 51.274913, 6.14837196, -1.826],
      ['Saturn', 261.12845, 11.12457, 9.65211087, 0.812],
      ['Uranus', 226.479029, 52.006481, 20.36013268, 5.818],
      ['Neptune', 266.518949, 3.382241, 29.93773233, 7.774],
    ],
  },
  {
    from: 'Sydney at dusk',
    place: { latitude: -33.8688, longitude: 151.2093, heightKm: 0 },
    time: '2026-12-29T09:30:00Z',
    bodies: [
      ['Sun', 237.927507, -4.658674, 0.98338863, -26.778],
      ['Moon', 121.078694, -40.367907, 0.00254476, -10.766],
      ['Mercury', 235.482095, -4.99749, 1.44369972, -1.196],
      ['Venus', 202.232328, -38.511191, 0.63361126, -4.593],
      ['Mars', 105.021238, -39.641373, 0.93469396, -0.101],
      ['Jupiter', 93.767558, -30.260688, 4.63706779, -2.392],
      ['Saturn', 323.436543, 48.965525, 9.34627168, 0.724],
      ['Uranus', 31.067706, 29.116135, 18.61406994, 5.619],
      ['Neptune', 314.094882, 46.772275, 29.9623176, 7.759],
    ],
  },
  {
    from: 'Quito in 1950',
    place: { latitude: -0.1807, longitude: -78.4678, heightKm: 2.85 },
    time: '1950-03-10T03:00:00Z',
    bodies: [
      ['Sun', 262.377608, -53.639705, 0.99321187, -26.757],
      ['Moon', 117.191356, -18.480982, 0.00248833, -10.63],
      ['Mercury', 240.269986, -64.364037, 1.30801305, -0.535],
      ['Venus', 162.692546, -75.842321, 0.43861989, -4.826],
      ['Mars', 89.130348, 36.090649, 0.68156736, -1.175],
      ['Jupiter', 216.492354, -71.41359, 5.92214507, -2.001],
      ['Saturn', 76.276592, 55.150486, 8.38168595, 0.462],
      ['Uranus', 303.054413, 42.164352, 18.70265425, 5.574],
      ['Neptune', 95.598588, 27.626964, 29.41343551, 7.86],
    ],
  },
  {
    from: 'Cape Town in 1986',
    place: { latitude: -33.9249, longitude: 18.4241, heightKm: 0 },
    time: '1986-02-09T18:00:00Z',
    bodies: [
      ['Sun', 249.610711, -3.748346, 0.98674682, -26.771],
      ['Moon', 254.395766, 4.13202, 0.00253757, -4.942],
      ['Mercury', 254.034505, 1.487054, 1.33439815, -1.34],
      ['Venus', 252.952416, 0.310876, 1.70488326, -3.905],
      ['Mars', 173.78685, -35.521064, 1.5182303, 0.976],
      ['Jupiter', 254.615018, 0.75946, 6.00364364, -1.997],
      ['Saturn', 179.015105, -36.183646, 10.23499681, 0.492],
      ['Uranus', 193.775707, -31.567361, 19.61133385, 5.692],
      ['Neptune', 208.837472, -28.03914, 30.9280887, 7.932],
    ],
  },
  {
    from: 'Honolulu in 2099',
    place: { latitude: 21.31, longitude: -157.86, heightKm: 0 },
    time: '2099-10-23T16:00:00Z',
    bodies: [
      ['Sun', 99.532626, -7.809459, 0.99514763, -26.753],
      ['Moon', 275.576814, -52.582096, 0.00272756, -10.977],
      ['Mercury', 101.162293, -11.714788, 0.66768855, 4.982],
      ['Venus', 100.044701, -32.357262, 1.5029363, -3.89],
      ['Mars', 277.23894, 0.847893, 0.4327894, -2.495],
      ['Jupiter', 98.321148, 13.254047, 6.36466838, -1.688],
      ['Saturn', 97.24727, 3.843123, 10.61726948, 0.837],
      ['Uranus', 278.828223, -3.526745, 19.00019639, 5.76],
      ['Neptune', 98.217143, 36.283758, 30.91285031, 7.851],
    ],
  },
  {
    from: 'Ushuaia in 1901',
    place: { latitude: -54.8019, longitude: -68.303, heightKm: 0 },
    time: '1901-07-01T22:00:00Z',
    bodies: [
      ['Sun', 290.881709, -13.668767, 1.0167372, -26.706],
      ['Moon', 107.935768, 10.257932, 0.00261193, -12.528],
      ['Mercury', 301.734327, -0.790656, 0.61059613, 2.297],
      ['Venus', 304.489607, -3.759834, 1.63033459, -3.89],
      ['Mars', 352.036245, 31.77762, 1.53398176, 0.959],
      ['Jupiter', 109.829095, 14.470601, 4.19249815, -2.699],
      ['Saturn', 113.747262, 10.679394, 9.04475609, 0.064],
      ['Uranus', 88.827568, 28.750508, 18.16941799, 5.522],
      ['Neptune', 282.02607, -18.993649, 30.88143034, 7.935],
    ],
  },
  {
    from: 'Tromsø in the polar night',
    place: { latitude: 69.6492, longitude: 18.9553, heightKm: 0 },
    time: '2024-01-18T17:00:00Z',
    bodies: [
      ['Sun', 263.846037, -19.687159, 0.98385394, -26.777],
      ['Moon', 179.18272, 34.003432, 0.00249569, -10.464],
      ['Mercury', 286.22719, -30.05404, 1.12065001, -0.232],
      ['Venus', 298.708673, -33.312637, 1.28853334, -3.979],
      ['Mars', 280.143609, -29.10475, 2.36622302, 1.29],
      ['Jupiter', 176.901803, 32.868918, 4.75402116, -2.446],
      ['Saturn', 232.677534, 1.020974, 10.50147675, 0.983],
      ['Uranus', 161.801244, 36.730569, 19.23607608, 5.72],
      ['Neptune', 216.403765, 13.608354, 30.42282173, 7.795],
    ],
  },
]
const KM_PER_AU = 149_597_870.7

describe.each(HORIZONS)('from $from', ({ place, time, bodies }) => {
  const date = new Date(time)

  test.each(bodies)('%s is where JPL Horizons says', (name, azimuth, elevation, distance) => {
    const found = bodyToSky(name, place, date)
    expect(angleBetween(found, { azimuth, elevation })).toBeLessThan(0.05)
    expect(found.distanceKm / (distance * KM_PER_AU)).toBeCloseTo(1, 3)
  })

  test.each(bodies)('%s is as bright as JPL Horizons says', (name, _az, _el, _au, magnitude) => {
    // Beside the Sun, brightness changes quickly and the estimates for it differ.
    const sun = bodyToSky('Sun', place, date)
    const isNearSun = name !== 'Sun' && angleBetween(sun, bodyToSky(name, place, date)) < 10
    expect(Math.abs(bodyMagnitude(name, date) - magnitude)).toBeLessThan(isNearSun ? 1 : 0.4)
  })
})

test('the Moon is seen against different stars from different places', () => {
  const time = new Date('2026-12-24T01:28:00Z')
  // Jupiter is so far away that it stands still, so only the Moon's own shift is left.
  const fromJupiter = (latitude: number, longitude: number) => {
    const place = { latitude, longitude, heightKm: 0 }
    return angleBetween(bodyToSky('Moon', place, time), bodyToSky('Jupiter', place, time))
  }
  expect(Math.abs(fromJupiter(69.6, 19) - fromJupiter(-0.2, -78.5))).toBeGreaterThan(0.3)
})

/*
 * From NASA JPL Horizons, read on 2026-12-29: the Sun's airless apparent right ascension and
 * declination from 0 degrees north and east, less the apparent sidereal time there.
 */
test.each([
  ['the March equinox', '2026-03-20T14:46:00Z', 0.000095, -39.651112],
  ['near the June solstice', '2026-06-21T12:00:00Z', 23.438807, 0.454387],
  ['a December evening', '2026-12-29T18:00:00Z', -23.194588, -89.470837],
  ['long ago, at night in Greenwich', '1950-10-05T03:30:00Z', -4.481696, 124.66994],
])('the Sun is straight overhead in the right place at %s', (_, time, latitude, longitude) => {
  const found = sunOverheadAt(new Date(time))
  // 0.01 degrees is about a kilometre.
  expect(Math.abs(found.latitude - latitude)).toBeLessThan(0.01)
  expect(Math.abs(found.longitude - longitude)).toBeLessThan(0.01)
  const { elevation } = bodyToSky('Sun', { ...found, heightKm: 0 }, new Date(time))
  expect(elevation).toBeGreaterThan(89.99)
})
