import type { Aircraft } from './aircraft.ts'

export interface AircraftQuery {
  latitude: number
  longitude: number
  radiusNm: number
}

export interface AircraftAnswer {
  aircraft: Aircraft[]
  /** How many more requests the source will accept today, or null if it did not say. */
  quotaRemaining: number | null
  /** When it will accept a full day's requests again, or null if it did not say. */
  quotaResetsAt: number | null
}

/** One source of live aircraft. Another source can take AvioADSB's place by providing this. */
export interface AircraftProvider {
  name: string
  /** The source allows one request in this time. */
  shortestIntervalMs: number
  /** Rejects with a SourceError if the source fails or its response is malformed. */
  fetchAircraft: (query: AircraftQuery) => Promise<AircraftAnswer>
}
