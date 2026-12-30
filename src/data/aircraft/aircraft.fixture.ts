import type { Aircraft } from './aircraft.ts'

/** An Airbus A320 over Greenwich, flying east at 450 knots and 35,000 feet, unless told otherwise. */
export function makeAircraft(changes: Partial<Aircraft> = {}): Aircraft {
  return {
    id: 'abc123',
    latitude: 51.4779,
    longitude: 0,
    positionAgeSeconds: 0,
    onGround: false,
    geometricAltitudeFeet: null,
    barometricAltitudeFeet: 35_000,
    groundSpeedKnots: 450,
    trackDegrees: 90,
    headingDegrees: null,
    verticalRateFeetPerMinute: 0,
    callsign: 'BAW123',
    registration: 'G-TEST',
    typeCode: 'A320',
    category: null,
    ...changes,
  }
}
