export interface Airport {
  /** The town or city it serves. */
  city: string
  /** The code that travellers know, such as `LHR`, or the ICAO code of an airport without one. */
  code: string
}

/**
 * What is known about a callsign. It may not match today's flight, because airlines change their
 * routes and the lists are kept by hand.
 */
export interface UsualRoute {
  airline: string | null
  /** The airports in the order the aircraft calls at them. Empty if they are not known. */
  airports: Airport[]
}

/** One place to look up callsigns. Another can take adsbdb's place by providing this. */
export interface RouteProvider {
  name: string
  /**
   * Resolves to null if nothing is known about the callsign. Rejects with a SourceError if the source
   * fails or its response is malformed.
   */
  fetchRoute: (callsign: string) => Promise<UsualRoute | null>
}
