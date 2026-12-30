import { toDegrees } from '../astro/angles.ts'
import type { Place } from '../astro/place.ts'
import { angleBetween, type SkyPosition } from '../astro/sky-position.ts'
import { BODIES, bodyMagnitude, bodyToSky, type BodyName } from '../astro/solar-system.ts'
import { findVisibility, type Visibility } from '../astro/visibility.ts'

/** The Sun, the Moon or a planet, as the Observer sees it now. */
export interface SkyBody {
  name: BodyName
  position: SkyPosition
  magnitude: number
  visibility: Visibility
}

export type SkyBodies = Record<BodyName, SkyBody>

export function findBodies(place: Place, time: Date): SkyBodies {
  const sun = bodyToSky('Sun', place, time)
  const found = BODIES.map((name): [BodyName, SkyBody] => {
    const position = name === 'Sun' ? sun : bodyToSky(name, place, time)
    const magnitude = bodyMagnitude(name, time)
    const sighting = { kind: 'natural', elevation: position.elevation, magnitude } as const
    return [
      name,
      { name, position, magnitude, visibility: findVisibility(sighting, sun.elevation) },
    ]
  })
  // `BODIES` holds every name.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return Object.fromEntries(found) as SkyBodies
}

const SUN_RADIUS_KM = 695_700
const MOON_RADIUS_KM = 1737.4
/** At their true half a degree, they would be too small to show the Moon's phase on a phone. */
const SMALLEST_RADIUS_PIXELS = 16

/**
 * How large to draw the Sun and the Moon, as the angle from the middle to the edge in degrees. They
 * are true to life once zoomed in, and otherwise larger. They never grow into each other, so that
 * only a real eclipse looks like one.
 */
export function discRadii(
  sun: SkyPosition,
  moon: SkyPosition,
  degreesPerPixel: number,
): { sun: number; moon: number } {
  const trueSun = toDegrees(Math.asin(SUN_RADIUS_KM / sun.distanceKm))
  const trueMoon = toDegrees(Math.asin(MOON_RADIUS_KM / moon.distanceKm))
  const smallest = Math.min(SMALLEST_RADIUS_PIXELS * degreesPerPixel, angleBetween(sun, moon) / 2)
  return { sun: Math.max(trueSun, smallest), moon: Math.max(trueMoon, smallest) }
}

/** Large enough to tell a hollow marker from a solid one. */
const SMALLEST_MARKER = 13

/** How large to draw a planet's marker, or the Moon's, in pixels across. 0 is none at all. */
export function markerSize(
  { name, magnitude, visibility }: Pick<SkyBody, 'name' | 'magnitude' | 'visibility'>,
  moonRadiusPixels: number,
): number {
  if (name === 'Sun') return 0
  // The Moon shows itself. Only when it cannot be seen does it need a ring, just outside its edge.
  if (name === 'Moon') return visibility.isVisible ? 0 : 2 * moonRadiusPixels + 6
  // Brighter planets are larger, like the stars.
  const size = visibility.isVisible ? Math.max(SMALLEST_MARKER, 12 - 1.5 * magnitude) : 14
  // Saturn needs room for its rings.
  return name === 'Saturn' ? size * 1.7 : size
}
