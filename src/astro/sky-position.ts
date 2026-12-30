import { gstime } from 'satellite.js'
import { toDegrees, toRadians, wrapDegrees } from './angles.ts'
import type { Place, Position } from './place.ts'

/** A direction in the Observer's sky, in degrees. The air's bending of light is ignored. */
export interface SkyDirection {
  /** Clockwise from true north: 0 up to, but not including, 360. */
  azimuth: number
  /** Up from the horizon: -90 to 90. Below 0, it is not Overhead. */
  elevation: number
}

export interface SkyPosition extends SkyDirection {
  distanceKm: number
}

/** A direction among the stars, in degrees. */
export interface Equatorial {
  rightAscension: number
  declination: number
}

/** Kilometres from the centre of the Earth, with Z towards the North Pole. */
export interface Vector {
  x: number
  y: number
  z: number
}

// The WGS84 ellipsoid, which satellite navigation uses.
export const EQUATOR_RADIUS_KM = 6378.137
export const FLATTENING = 1 / 298.257223563
const ECCENTRICITY_SQUARED = FLATTENING * (2 - FLATTENING)

/** How fast the Earth turns, in radians a second. */
export const EARTH_TURN = 7.292115e-5

const J2000_MS = Date.UTC(2000, 0, 1, 12)
const CENTURY_MS = 36_525 * 24 * 60 * 60 * 1000

/** Finds an aircraft, or anything else given by its place, allowing for the Earth's curve. */
export function placeToSky(target: Place, observer: Place): SkyPosition {
  return earthFixedToSky(toEarthFixed(target), observer)
}

/** Finds a satellite from the position SGP4 gives, whose axes do not turn with the Earth. */
export const satelliteToSky = (fromEarthCentre: Vector, observer: Place, time: Date): SkyPosition =>
  toSkyPosition(watchFrom(observer, time).findOffset(fromEarthCentre))

/**
 * Gets ready to find many satellites at one time, by working out once what is the same for them all.
 * Both functions take what SGP4 gives, whose axes do not turn with the Earth.
 */
export function watchFrom(observer: Place, time: Date) {
  const turn = -gstime(time)
  const toObserver = (vector: Vector) => toEastNorthUp(turnAboutPole(vector, turn), observer)
  // The way to an axis of the Observer's, one row for each.
  const [x, y, z] = [
    toObserver({ x: 1, y: 0, z: 0 }),
    toObserver({ x: 0, y: 1, z: 0 }),
    toObserver({ x: 0, y: 0, z: 1 }),
  ]
  const from = toEastNorthUp(toEarthFixed(observer), observer)

  const rotate = (vector: Vector): EastNorthUp => ({
    east: x.east * vector.x + y.east * vector.y + z.east * vector.z,
    north: x.north * vector.x + y.north * vector.y + z.north * vector.z,
    up: x.up * vector.x + y.up * vector.y + z.up * vector.z,
  })

  /** How far a satellite is from the Observer, in kilometres. */
  function findOffset(position: Vector): EastNorthUp {
    const { east, north, up } = rotate(position)
    return { east: east - from.east, north: north - from.north, up: up - from.up }
  }

  /**
   * How a satellite moves past the Observer, in kilometres a second. The Observer turns with the
   * Earth, so this is not its speed along its orbit.
   */
  const findMotion = (position: Vector, velocity: Vector): EastNorthUp =>
    rotate({
      x: velocity.x + EARTH_TURN * position.y,
      y: velocity.y - EARTH_TURN * position.x,
      z: velocity.z,
    })

  return { findOffset, findMotion }
}

/**
 * Finds a star, planet, the Sun or the Moon. The coordinates must be for the equator and equinox of
 * the same time, so pass a star catalogue's through `fromJ2000` first. For the Moon, they must also
 * be as seen from the Observer's place, because it is near enough for that to matter.
 */
export function equatorialToSky(
  { rightAscension, declination }: Equatorial,
  observer: Position,
  time: Date,
): SkyDirection {
  const direction = toVector(toRadians(rightAscension), toRadians(declination))
  return toSkyDirection(toEastNorthUp(turnAboutPole(direction, -gstime(time)), observer))
}

/**
 * Turns J2000 coordinates, which star catalogues use, into those for another time. The Earth's axis
 * wobbles slowly, which moves the stars by up to 1.4 degrees a century.
 */
export function fromJ2000({ rightAscension, declination }: Equatorial, time: Date): Equatorial {
  // The IAU 1976 precession angles, in arcseconds.
  const t = (time.getTime() - J2000_MS) / CENTURY_MS
  const zeta = arcseconds(2306.2181 * t + 0.30188 * t ** 2 + 0.017998 * t ** 3)
  const z = arcseconds(2306.2181 * t + 1.09468 * t ** 2 + 0.018203 * t ** 3)
  const theta = arcseconds(2004.3109 * t - 0.42665 * t ** 2 - 0.041833 * t ** 3)

  const start = toVector(toRadians(rightAscension) + zeta, toRadians(declination))
  const tilted = {
    x: Math.cos(theta) * start.x - Math.sin(theta) * start.z,
    y: start.y,
    z: Math.sin(theta) * start.x + Math.cos(theta) * start.z,
  }
  return {
    rightAscension: wrapDegrees(toDegrees(Math.atan2(tilted.y, tilted.x) + z)),
    declination: toDegrees(Math.atan2(tilted.z, Math.hypot(tilted.x, tilted.y))),
  }
}

/** The angle between two directions, in degrees. */
export function angleBetween(a: SkyDirection, b: SkyDirection): number {
  const from = directionToEastNorthUp(a)
  const to = directionToEastNorthUp(b)
  const apart = Math.hypot(from.east - to.east, from.north - to.north, from.up - to.up)
  // Unlike an arccosine, this is exact for small angles.
  return toDegrees(2 * Math.asin(Math.min(1, apart / 2)))
}

/** The way from one thing in the Observer's sky to another, measured on the Observer's axes. */
export function directionFrom(start: SkyPosition, end: SkyPosition): SkyDirection {
  const from = directionToEastNorthUp(start, start.distanceKm)
  const to = directionToEastNorthUp(end, end.distanceKm)
  return toSkyDirection({
    east: to.east - from.east,
    north: to.north - from.north,
    up: to.up - from.up,
  })
}

/** Along the Observer's own axes. For an offset from the Observer, it is in kilometres. */
export interface EastNorthUp {
  east: number
  north: number
  up: number
}

/**
 * Where something in the Observer's sky really is, on axes that turn with the Earth: X towards 0
 * degrees of longitude on the equator, and Z towards the North Pole.
 */
export const skyToEarthFixed = (position: SkyPosition, observer: Place): Vector =>
  earthFixedFrom(observer)(directionToEastNorthUp(position, position.distanceKm))

/** The same for many things, given as offsets from one Observer. */
export function earthFixedFrom(observer: Place): (offset: EastNorthUp) => Vector {
  const from = toEarthFixed(observer)
  const sinLatitude = Math.sin(toRadians(observer.latitude))
  const cosLatitude = Math.cos(toRadians(observer.latitude))
  const sinLongitude = Math.sin(toRadians(observer.longitude))
  const cosLongitude = Math.cos(toRadians(observer.longitude))
  return ({ east, north, up }) => {
    const outward = cosLatitude * up - sinLatitude * north
    return {
      x: from.x + cosLongitude * outward - sinLongitude * east,
      y: from.y + sinLongitude * outward + cosLongitude * east,
      z: from.z + cosLatitude * north + sinLatitude * up,
    }
  }
}

/** Turns a position on the axes SGP4 uses, which stay still, onto axes that turn with the Earth. */
export const inertialToEarthFixed = (position: Vector, time: Date): Vector =>
  turnAboutPole(position, -gstime(time))

/** Turns a position back onto axes that stay still. The other way round is `inertialToEarthFixed`. */
export const earthFixedToInertial = (position: Vector, time: Date): Vector =>
  turnAboutPole(position, gstime(time))

/** Turns a direction or a speed onto axes that turn with the Earth. */
export function directionToEarthFixed(vector: EastNorthUp, observer: Place): Vector {
  const toFixed = earthFixedFrom(observer)
  const from = toFixed({ east: 0, north: 0, up: 0 })
  const to = toFixed(vector)
  return { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }
}

function earthFixedToSky(target: Vector, observer: Place): SkyPosition {
  const from = toEarthFixed(observer)
  return toSkyPosition(
    toEastNorthUp({ x: target.x - from.x, y: target.y - from.y, z: target.z - from.z }, observer),
  )
}

/** Turns an offset from the Observer into a direction and a distance. */
export function toSkyPosition(offset: EastNorthUp): SkyPosition {
  return {
    ...toSkyDirection(offset),
    distanceKm: Math.hypot(offset.east, offset.north, offset.up),
  }
}

/** The WGS84 position of a place, on axes that turn with the Earth. */
export function toEarthFixed({ latitude, longitude, heightKm }: Place): Vector {
  const sinLatitude = Math.sin(toRadians(latitude))
  const cosLatitude = Math.cos(toRadians(latitude))
  const radius = EQUATOR_RADIUS_KM / Math.sqrt(1 - ECCENTRICITY_SQUARED * sinLatitude ** 2)
  return {
    x: (radius + heightKm) * cosLatitude * Math.cos(toRadians(longitude)),
    y: (radius + heightKm) * cosLatitude * Math.sin(toRadians(longitude)),
    z: (radius * (1 - ECCENTRICITY_SQUARED) + heightKm) * sinLatitude,
  }
}

/** Turns a direction on the Earth's axes into one on the Observer's. */
function toEastNorthUp({ x, y, z }: Vector, { latitude, longitude }: Position): EastNorthUp {
  const sinLatitude = Math.sin(toRadians(latitude))
  const cosLatitude = Math.cos(toRadians(latitude))
  const sinLongitude = Math.sin(toRadians(longitude))
  const cosLongitude = Math.cos(toRadians(longitude))
  const outward = cosLongitude * x + sinLongitude * y
  return {
    east: cosLongitude * y - sinLongitude * x,
    north: cosLatitude * z - sinLatitude * outward,
    up: cosLatitude * outward + sinLatitude * z,
  }
}

function directionToEastNorthUp({ azimuth, elevation }: SkyDirection, length = 1): EastNorthUp {
  const flat = length * Math.cos(toRadians(elevation))
  return {
    east: flat * Math.sin(toRadians(azimuth)),
    north: flat * Math.cos(toRadians(azimuth)),
    up: length * Math.sin(toRadians(elevation)),
  }
}

/** Straight up and straight down have no true azimuth, so any value may come back for them. */
function toSkyDirection({ east, north, up }: EastNorthUp): SkyDirection {
  return {
    azimuth: wrapDegrees(toDegrees(Math.atan2(east, north))),
    // Unlike an arcsine, this cannot go past 90 degrees, and it is exact near the zenith.
    elevation: toDegrees(Math.atan2(up, Math.hypot(east, north))),
  }
}

function turnAboutPole({ x, y, z }: Vector, radians: number): Vector {
  const sin = Math.sin(radians)
  const cos = Math.cos(radians)
  return { x: cos * x - sin * y, y: sin * x + cos * y, z }
}

function toVector(rightAscension: number, declination: number): Vector {
  return {
    x: Math.cos(declination) * Math.cos(rightAscension),
    y: Math.cos(declination) * Math.sin(rightAscension),
    z: Math.sin(declination),
  }
}

const arcseconds = (angle: number) => toRadians(angle / 3600)
