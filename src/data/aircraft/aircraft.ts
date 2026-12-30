/** `sky` covers 100 km around the Observer; `globe` covers 100 nautical miles. */
export type AircraftRange = 'sky' | 'globe'

/**
 * One aircraft in Gazer's own format, whichever source it came from. A value that the aircraft did not
 * send, or that made no sense, is null.
 */
export interface Aircraft {
  /** The 24-bit ICAO address in lower-case hex. It starts with `~` if the address is not a real one. */
  id: string
  latitude: number
  longitude: number
  /** How old the position already was when the data was fetched. */
  positionAgeSeconds: number | null
  onGround: boolean
  /** Measured by satellite navigation, so the better choice for placing the aircraft in the sky. */
  geometricAltitudeFeet: number | null
  /** Measured by air pressure, as pilots and air traffic control quote it. */
  barometricAltitudeFeet: number | null
  groundSpeedKnots: number | null
  /** The direction of travel over the ground, clockwise from true north. */
  trackDegrees: number | null
  /** The direction the nose points, clockwise from true north. */
  headingDegrees: number | null
  verticalRateFeetPerMinute: number | null
  callsign: string | null
  registration: string | null
  /** The ICAO type code, such as `A320`. */
  typeCode: string | null
  /** The ADS-B emitter category, such as `A3` for a large aircraft or `A7` for a helicopter. */
  category: string | null
}
