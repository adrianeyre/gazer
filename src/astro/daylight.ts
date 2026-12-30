import type { Position } from './place.ts'
import { bodyToSky } from './solar-system.ts'

/**
 * How high the middle of the Sun is as its top edge rises or sets, in degrees. The air bends its light
 * by about 0.57 degrees, and the Sun is 0.53 across.
 */
const SUNRISE = -0.833

/** Whether any of the Sun is up at a place. Near the poles, that can be so for months, or not. */
export const isDay = ({ latitude, longitude }: Position, time: Date): boolean =>
  bodyToSky('Sun', { latitude, longitude, heightKm: 0 }, time).elevation > SUNRISE
