import type { Position } from './place.ts'
import { text } from '../text/text.ts'

export type ParsedCoordinates = { position: Position } | { problem: string }

const ANGLE = String.raw`([+-]?)(\d+(?:\.\d+)?)\s*°?\s*(?:(\d+(?:\.\d+)?)\s*'\s*(?:(\d+(?:\.\d+)?)\s*"\s*)?)?([NSEW]?)`
// Digits must have something between them, or "515" would be read as 51 and 5.
const PAIR = new RegExp(`^${ANGLE}(?:\\s*[,;]\\s*|\\s+|(?<=[NSEW°'"]))${ANGLE}$`)

const EXAMPLE = '51.48, -0.01'

/**
 * Reads coordinates as people write or paste them: `51.48, -0.01`, `51.48N 0.01W` or
 * `51°28'40"N 0°0'5"W`. Latitude comes first unless letters say otherwise.
 */
export function parseCoordinates(typed: string): ParsedCoordinates {
  const tidied = typed
    .trim()
    .toUpperCase()
    .replace(/[−–]/g, '-')
    .replace(/[′’‘]/g, "'")
    .replace(/[″”“]|''/g, '"')
  if (tidied === '') return { problem: text.coordinates.empty(EXAMPLE) }

  const match = PAIR.exec(tidied)
  if (!match) {
    return {
      problem: text.coordinates.unreadable(EXAMPLE),
    }
  }
  const first = readAngle(match.slice(1, 6))
  const second = readAngle(match.slice(6, 11))
  if ('problem' in first) return first
  if ('problem' in second) return second

  const isSwapped = isEastWest(first.letter) || isNorthSouth(second.letter)
  const [latitude, longitude] = isSwapped ? [second, first] : [first, second]
  if (isEastWest(latitude.letter) || isNorthSouth(longitude.letter)) {
    return { problem: text.coordinates.oneOfEach }
  }
  if (Math.abs(latitude.degrees) > 90) {
    return { problem: text.coordinates.latitude }
  }
  if (Math.abs(longitude.degrees) > 180) {
    return { problem: text.coordinates.longitude }
  }
  return { position: { latitude: latitude.degrees, longitude: longitude.degrees } }
}

/** Writes a position in words, such as "51.48° N, 0.01° W". */
export function formatPosition({ latitude, longitude }: Position, decimals = 2): string {
  const north = `${Math.abs(latitude).toFixed(decimals)}° ${latitude < 0 ? 'S' : 'N'}`
  const east = `${Math.abs(longitude).toFixed(decimals)}° ${longitude < 0 ? 'W' : 'E'}`
  return `${north}, ${east}`
}

function readAngle(
  parts: (string | undefined)[],
): { degrees: number; letter: string } | { problem: string } {
  const [sign = '', whole, minutes = '0', seconds = '0', letter = ''] = parts
  if (sign !== '' && letter !== '') {
    return { problem: text.coordinates.signAndLetter }
  }
  if (Number(minutes) >= 60 || Number(seconds) >= 60) {
    return { problem: text.coordinates.minutes }
  }
  const size = Number(whole) + Number(minutes) / 60 + Number(seconds) / 3600
  const isNegative = sign === '-' || letter === 'S' || letter === 'W'
  return { degrees: isNegative ? -size : size, letter }
}

const isNorthSouth = (letter: string) => letter === 'N' || letter === 'S'
const isEastWest = (letter: string) => letter === 'E' || letter === 'W'
