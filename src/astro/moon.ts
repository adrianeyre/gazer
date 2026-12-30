import { toRadians } from './angles.ts'
import { angleBetween, directionFrom, type SkyDirection, type SkyPosition } from './sky-position.ts'

/** The way to the Sun for someone on the Moon, measured against the Observer's horizon and north. */
export function sunFromMoon(moon: SkyPosition, sun: SkyPosition): SkyDirection {
  return directionFrom(moon, sun)
}

/** How much of the Moon's face is lit for the Observer: 0 when new and 1 when full. */
export function moonLitFraction(moon: SkyPosition, sun: SkyPosition): number {
  return (1 - Math.cos(toRadians(angleBetween(moon, sunFromMoon(moon, sun))))) / 2
}
