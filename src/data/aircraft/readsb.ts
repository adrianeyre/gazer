import { SourceError } from '../source.ts'
import type { Aircraft } from './aircraft.ts'

/**
 * Reads a response in the format of readsb, the receiver software that AvioADSB and similar sources copy.
 * Drops malformed records and ground vehicles. Throws if the response as a whole is unusable.
 */
export function parseReadsbResponse(body: string): Aircraft[] {
  let response: unknown
  try {
    response = JSON.parse(body)
  } catch {
    throw new SourceError('response is not JSON')
  }
  if (!isRecord(response) || !Array.isArray(response.ac)) {
    throw new SourceError('response has no list of aircraft')
  }
  const readings = response.ac.map(readAircraft)
  if (readings.length > 0 && readings.every((aircraft) => aircraft === null)) {
    throw new SourceError('every aircraft record is malformed')
  }
  return readings.filter((aircraft) => aircraft !== null).filter((aircraft) => !isVehicle(aircraft))
}

function readAircraft(record: unknown): Aircraft | null {
  if (!isRecord(record)) return null
  const id = readText(record.hex)?.toLowerCase()
  const latitude = readNumber(record.lat, -90, 90)
  const longitude = readNumber(record.lon, -180, 180)
  if (!id || !/^~?[0-9a-f]{6}$/.test(id) || latitude === null || longitude === null) return null

  return {
    id,
    latitude,
    longitude,
    positionAgeSeconds: readNumber(record.seen_pos, 0),
    onGround: record.alt_baro === 'ground',
    geometricAltitudeFeet: readNumber(record.alt_geom),
    barometricAltitudeFeet: readNumber(record.alt_baro),
    groundSpeedKnots: readNumber(record.gs, 0),
    trackDegrees: readNumber(record.track, 0, 360),
    headingDegrees: readNumber(record.true_heading, 0, 360),
    verticalRateFeetPerMinute: readNumber(record.baro_rate) ?? readNumber(record.geom_rate),
    callsign: readText(record.flight),
    registration: readText(record.r),
    typeCode: readText(record.t),
    category: readText(record.category),
  }
}

/** Airport vehicles and fixed obstacles also send positions. Their categories start with C. */
function isVehicle({ category, typeCode }: Aircraft): boolean {
  return category?.startsWith('C') === true || typeCode === 'GND' || typeCode === 'TWR'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readNumber(value: unknown, lowest = -Infinity, highest = Infinity): number | null {
  const isUsable =
    typeof value === 'number' && Number.isFinite(value) && value >= lowest && value <= highest
  return isUsable ? value : null
}

function readText(value: unknown): string | null {
  return (typeof value === 'string' && value.trim()) || null
}
