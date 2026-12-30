import type { EastNorthUp } from '../../astro/sky-position.ts'

/*
 * Where many satellites are at one moment. With the full catalogue there are about 17,000, and the
 * page needs them all in every frame, so they are rows of numbers and not objects. The worker can
 * also hand them over without a copy.
 */

/** What the worker finds out about a satellite. */
interface Found {
  /** Kilometres from the Observer. */
  offset: EastNorthUp
  /** How it moves past the Observer, in kilometres a second. */
  motion: EastNorthUp
  /** Along its orbit, in kilometres a second. */
  speedKmS: number
  /** False in the Earth's shadow. */
  isSunlit: boolean
}

/** Each satellite has its offset, its motion, its speed, and 1 if it is sunlit. NaN is no answer. */
export const NUMBERS_EACH = 8

export function writeSighting(numbers: Float32Array, index: number, found: Found) {
  const { offset, motion, speedKmS, isSunlit } = found
  const at = index * NUMBERS_EACH
  numbers[at] = offset.east
  numbers[at + 1] = offset.north
  numbers[at + 2] = offset.up
  numbers[at + 3] = motion.east
  numbers[at + 4] = motion.north
  numbers[at + 5] = motion.up
  numbers[at + 6] = speedKmS
  numbers[at + 7] = isSunlit ? 1 : 0
}

/** Satellites at a moment between two that the worker has answered for. */
export interface Between {
  start: Float32Array
  end: Float32Array
  /** From the start to the end. */
  seconds: number
  /** How far along the moment is, from 0 to 1. */
  amount: number
}

export type SightingReader = ReturnType<typeof readBetween>

/**
 * Reads satellites part of the way between two moments. Each follows a curve that fits its motion at
 * both ends (a cubic Hermite spline).
 */
export function readBetween({ start, end, seconds, amount }: Between) {
  const left = 1 - amount
  const fromStart = left ** 2 * (1 + 2 * amount)
  const fromEnd = amount ** 2 * (1 + 2 * left)
  const fromStartMotion = seconds * amount * left ** 2
  const fromEndMotion = -seconds * amount ** 2 * left
  const nearer = amount < 0.5 ? start : end

  const blend = (at: number) =>
    fromStart * (start[at] ?? NaN) +
    fromEnd * (end[at] ?? NaN) +
    fromStartMotion * (start[at + 3] ?? NaN) +
    fromEndMotion * (end[at + 3] ?? NaN)

  /** For what changes evenly enough between the two. */
  const mix = (at: number) => left * (start[at] ?? NaN) + amount * (end[at] ?? NaN)

  return {
    /** How far a satellite is from the Observer, in kilometres, or null if there is no answer. */
    offset(index: number): EastNorthUp | null {
      const at = index * NUMBERS_EACH
      const offset = { east: blend(at), north: blend(at + 1), up: blend(at + 2) }
      return Number.isFinite(offset.east + offset.north + offset.up) ? offset : null
    },
    /** How it moves past the Observer, in kilometres a second. */
    motion(index: number): EastNorthUp {
      const at = index * NUMBERS_EACH + 3
      return { east: mix(at), north: mix(at + 1), up: mix(at + 2) }
    },
    speedKmS(index: number): number {
      return mix(index * NUMBERS_EACH + 6)
    },
    isSunlit: (index: number) => nearer[index * NUMBERS_EACH + 7] === 1,
  }
}
