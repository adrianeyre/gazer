import { eciToGeodetic, geodeticToEcf, gstime } from 'satellite.js'
import { describe, expect, test } from 'vitest'
import { toDegrees, toRadians, wrapDegrees } from './angles.ts'
import type { Place } from './place.ts'
import { createRandom, samplePositions } from './random.fixture.ts'
import {
  equatorialToSky,
  fromJ2000,
  placeToSky,
  satelliteToSky,
  skyToEarthFixed,
  toEarthFixed,
  type SkyDirection,
} from './sky-position.ts'

const GREENWICH = { latitude: 51.4779, longitude: -0.0015, heightKm: 0.046 }
const SYDNEY = { latitude: -33.87, longitude: 151.2, heightKm: 0.05 }
const NEAR_SOUTH_POLE = { latitude: -89.9, longitude: -70.4, heightKm: 2.8 }

const random = createRandom()
const between = (low: number, high: number) => low + random() * (high - low)
const OBSERVERS: Place[] = samplePositions(500).map((position) => ({
  ...position,
  heightKm: between(-0.4, 5),
}))

/** Unit vector pointing east, north and up. */
function toUnit({ azimuth, elevation }: SkyDirection): [number, number, number] {
  const flat = Math.cos(toRadians(elevation))
  return [
    flat * Math.sin(toRadians(azimuth)),
    flat * Math.cos(toRadians(azimuth)),
    Math.sin(toRadians(elevation)),
  ]
}

/** Compares directions rather than azimuths, which mean little near the top of the sky. */
function degreesApart(a: SkyDirection, b: SkyDirection): number {
  const [ax, ay, az] = toUnit(a)
  const [bx, by, bz] = toUnit(b)
  return toDegrees(2 * Math.asin(Math.min(1, Math.hypot(ax - bx, ay - by, az - bz) / 2)))
}

function expectInRange({ azimuth, elevation }: SkyDirection) {
  expect(azimuth).toBeGreaterThanOrEqual(0)
  expect(azimuth).toBeLessThan(360)
  expect(Math.abs(elevation)).toBeLessThanOrEqual(90)
}

/** The point at a given direction and distance from the Observer, on the Earth's axes. */
function pointFrom(observer: Place, direction: SkyDirection, distanceKm: number) {
  const latitude = toRadians(observer.latitude)
  const longitude = toRadians(observer.longitude)
  const unit = toUnit(direction)
  const east = unit[0] * distanceKm
  const north = unit[1] * distanceKm
  const up = unit[2] * distanceKm
  const from = geodeticToEcf({ latitude, longitude, height: observer.heightKm })
  const outward = Math.cos(latitude) * up - Math.sin(latitude) * north
  return {
    x: from.x + Math.cos(longitude) * outward - Math.sin(longitude) * east,
    y: from.y + Math.sin(longitude) * outward + Math.cos(longitude) * east,
    z: from.z + Math.cos(latitude) * north + Math.sin(latitude) * up,
  }
}

describe('placeToSky', () => {
  test('something 10 km straight up is at the top of the sky', () => {
    const { elevation, distanceKm } = placeToSky({ ...GREENWICH, heightKm: 10.046 }, GREENWICH)
    expect(elevation).toBeCloseTo(90, 4)
    expect(distanceKm).toBeCloseTo(10, 6)
  })

  test.each([
    // One degree along the equator is a chord of 2 x 6378.137 x sin(0.5), half a degree down.
    ['east', { latitude: 0, longitude: 1 }, 90, -0.5, 111.3181],
    ['west', { latitude: 0, longitude: -1 }, 270, -0.5, 111.3181],
    // Along a meridian the WGS84 ellipsoid is tighter: 110.574 km to the degree.
    ['north', { latitude: 1, longitude: 0 }, 0, -0.5, 110.573],
    ['south', { latitude: -1, longitude: 0 }, 180, -0.5, 110.573],
  ])('one degree %s along the ground is below the horizon', (_, position, azimuth, down, km) => {
    const found = placeToSky(
      { ...position, heightKm: 0 },
      { latitude: 0, longitude: 0, heightKm: 0 },
    )
    expect(found.azimuth).toBeCloseTo(azimuth, 6)
    expect(found.elevation).toBeCloseTo(down, 2)
    expect(found.distanceKm).toBeCloseTo(km, 2)
  })

  test('the Earth’s curve hides an aircraft 10 km up once it is about 357 km away', () => {
    const observer = { latitude: 0, longitude: 0, heightKm: 0 }
    const elevationAt = (km: number) =>
      placeToSky({ latitude: 0, longitude: km / 111.3195, heightKm: 10 }, observer).elevation
    // On a flat Earth it would be 1.6 degrees up at both distances.
    expect(elevationAt(350)).toBeGreaterThan(0)
    expect(elevationAt(364)).toBeLessThan(0)
  })

  test('works across the 180 degree line', () => {
    const { azimuth, distanceKm } = placeToSky(
      { latitude: 0, longitude: -179.5, heightKm: 0 },
      { latitude: 0, longitude: 179.5, heightKm: 0 },
    )
    expect(azimuth).toBeCloseTo(90, 6)
    expect(distanceKm).toBeCloseTo(111.3181, 2)
  })

  test('gets back the direction and distance it started from, anywhere on the Earth', () => {
    for (const observer of OBSERVERS) {
      const direction = { azimuth: between(0, 360), elevation: between(-5, 90) }
      const distanceKm = between(1, 400)
      const { latitude, longitude, height } = eciToGeodetic(
        pointFrom(observer, direction, distanceKm),
        0,
      )
      const target = {
        latitude: toDegrees(latitude),
        longitude: toDegrees(longitude),
        heightKm: height,
      }

      const found = placeToSky(target, observer)
      expectInRange(found)
      expect(degreesApart(found, direction)).toBeLessThan(0.01)
      expect(Math.abs(found.distanceKm - distanceKm)).toBeLessThan(0.01)
    }
  })
})

describe('satelliteToSky', () => {
  // `satellite.test.ts` compares the ISS with JPL Horizons.
  test('gets back the direction and distance it started from, at any time', () => {
    for (const observer of OBSERVERS) {
      const direction = { azimuth: between(0, 360), elevation: between(-90, 90) }
      const distanceKm = between(200, 42_000)
      const time = new Date(between(Date.UTC(1957, 9, 4), Date.UTC(2100, 0, 1)))
      const { x, y, z } = pointFrom(observer, direction, distanceKm)
      const turned = gstime(time)
      const fromEarthCentre = {
        x: Math.cos(turned) * x - Math.sin(turned) * y,
        y: Math.sin(turned) * x + Math.cos(turned) * y,
        z,
      }

      const found = satelliteToSky(fromEarthCentre, observer, time)
      expectInRange(found)
      expect(degreesApart(found, direction)).toBeLessThan(1e-4)
      expect(Math.abs(found.distanceKm - distanceKm)).toBeLessThan(1e-4)
    }
  })
})

/*
 * NASA JPL Horizons (https://ssd.jpl.nasa.gov/horizons/), read on 2026-12-29: airless apparent
 * positions, in the order ICRF (J2000) right ascension and declination, the same for the equator of
 * the date, then azimuth and elevation.
 */
const HORIZONS = [
  {
    name: 'Jupiter from Greenwich in 1901',
    observer: GREENWICH,
    time: '1901-01-01T06:00:00Z',
    j2000: { rightAscension: 267.171418, declination: -23.120285 },
    ofDate: { rightAscension: 265.66726, declination: -23.084375 },
    sky: { azimuth: 115.498478, elevation: -9.383553 },
  },
  {
    name: 'Jupiter from Greenwich in 2026',
    observer: GREENWICH,
    time: '2026-12-29T12:00:00Z',
    j2000: { rightAscension: 148.762319, declination: 13.647589 },
    ofDate: { rightAscension: 149.133767, declination: 13.517476 },
    sky: { azimuth: 309.413049, elevation: -11.348881 },
  },
  {
    name: 'Jupiter from Greenwich in 2099',
    observer: GREENWICH,
    time: '2099-10-23T21:36:00Z',
    j2000: { rightAscension: 187.933425, declination: -2.21766 },
    ofDate: { rightAscension: 189.211249, declination: -2.765434 },
    sky: { azimuth: 343.457523, elevation: -40.157831 },
  },
  {
    name: 'Mars from Sydney',
    observer: SYDNEY,
    time: '2026-12-29T12:00:00Z',
    j2000: { rightAscension: 161.976883, declination: 11.085527 },
    ofDate: { rightAscension: 162.337289, declination: 10.940637 },
    sky: { azimuth: 82.603517, elevation: -8.682161 },
  },
  {
    name: 'the Moon from Greenwich',
    observer: GREENWICH,
    time: '2026-12-29T12:00:00Z',
    j2000: { rightAscension: 170.606408, declination: 0.191197 },
    ofDate: { rightAscension: 170.956612, declination: 0.041698 },
    sky: { azimuth: 283.479535, elevation: -10.459914 },
  },
  {
    name: 'the Sun from near the South Pole',
    observer: NEAR_SOUTH_POLE,
    time: '2026-12-29T12:00:00Z',
    j2000: { rightAscension: 278.055148, declination: -23.226945 },
    ofDate: { rightAscension: 278.46182, declination: -23.207411 },
    sky: { azimuth: 70.95098, elevation: 23.240082 },
  },
]

describe('equatorialToSky', () => {
  test.each(HORIZONS)('$name matches JPL Horizons', ({ observer, time, ofDate, sky }) => {
    const found = equatorialToSky(ofDate, observer, new Date(time))
    expectInRange(found)
    expect(degreesApart(found, sky)).toBeLessThan(0.02)
  })

  test.each(HORIZONS)('$name matches from J2000 too', ({ observer, time, j2000, sky }) => {
    const date = new Date(time)
    expect(degreesApart(equatorialToSky(fromJ2000(j2000, date), observer, date), sky)).toBeLessThan(
      0.03,
    )
  })

  test('gets back the right ascension and declination it started from, anywhere and any time', () => {
    for (const observer of OBSERVERS) {
      const time = new Date(between(Date.UTC(1900, 0, 1), Date.UTC(2101, 0, 1)))
      const star = { rightAscension: between(0, 360), declination: between(-90, 90) }

      const found = equatorialToSky(star, observer, time)
      expectInRange(found)

      const [east, north, up] = toUnit(found)
      const latitude = toRadians(observer.latitude)
      const outward = Math.cos(latitude) * up - Math.sin(latitude) * north
      const back = {
        azimuth: wrapDegrees(
          toDegrees(Math.atan2(east, outward) + gstime(time)) + observer.longitude,
        ),
        elevation: toDegrees(Math.asin(Math.cos(latitude) * north + Math.sin(latitude) * up)),
      }
      expect(
        degreesApart(back, { azimuth: star.rightAscension, elevation: star.declination }),
      ).toBeLessThan(1e-4)
    }
  })

  test('the celestial pole stands as high as the latitude, due north', () => {
    const pole = { rightAscension: 0, declination: 90 }
    const { azimuth, elevation } = equatorialToSky(pole, GREENWICH, new Date('2026-12-29'))
    expect(Math.min(azimuth, 360 - azimuth)).toBeCloseTo(0, 6)
    expect(elevation).toBeCloseTo(GREENWICH.latitude, 6)
  })

  test.each([90, -90])('a star stays at the same height all day at latitude %s', (latitude) => {
    for (let hour = 0; hour < 24; hour += 1) {
      const time = new Date(Date.UTC(2026, 11, 29, hour))
      const star = { rightAscension: 100, declination: 30 }
      const found = equatorialToSky(star, { latitude, longitude: 0 }, time)
      expectInRange(found)
      expect(found.elevation).toBeCloseTo(latitude > 0 ? 30 : -30, 6)
    }
  })
})

test('fromJ2000 changes nothing at the start of 2000', () => {
  const star = { rightAscension: 101.287, declination: -16.716 }
  const same = fromJ2000(star, new Date('2000-01-01T12:00:00Z'))
  expect(same.rightAscension).toBeCloseTo(star.rightAscension, 9)
  expect(same.declination).toBeCloseTo(star.declination, 9)
})

test('turning a sky position back into a place on the Earth undoes the way there', () => {
  OBSERVERS.forEach((observer, index) => {
    const target = OBSERVERS[(index + 1) % OBSERVERS.length] ?? observer
    const back = skyToEarthFixed(placeToSky(target, observer), observer)
    const { x, y, z } = toEarthFixed(target)
    expect(Math.hypot(back.x - x, back.y - y, back.z - z)).toBeLessThan(1e-6)
  })
})
