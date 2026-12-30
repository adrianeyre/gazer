import { fetchFromSource, SourceError } from '../source.ts'
import type { Airport, RouteProvider, UsualRoute } from './route.ts'

const TIMEOUT_MS = 10_000

/**
 * https://www.adsbdb.com. It needs no key, and allows each network about 512 requests a minute. Keep
 * it off the public site until its route data may be used there (#73).
 */
export const adsbdb: RouteProvider = {
  name: 'adsbdb',
  async fetchRoute(callsign) {
    const asked = callsign.toUpperCase()
    // It accepts nothing else, and an aircraft can send anything.
    if (!/^[A-Z0-9]{4,8}$/.test(asked)) return null
    try {
      const { text } = await fetchFromSource(`https://api.adsbdb.com/v0/callsign/${asked}`, {
        timeoutMs: TIMEOUT_MS,
      })
      return parseRoute(text, asked)
    } catch (error) {
      if (error instanceof SourceError && error.message === 'HTTP 404') return null
      throw error
    }
  },
}

function parseRoute(body: string, asked: string): UsualRoute | null {
  let answer: unknown
  try {
    answer = JSON.parse(body)
  } catch {
    throw new SourceError('response is not JSON')
  }
  const route = readRecord(readRecord(answer)?.response)?.flightroute
  if (!isRecord(route)) throw new SourceError('response has no route')
  // It also looks up the airlines' two-letter codes, which aircraft do not send, so a match by one of
  // those is a different flight.
  if ((route.callsign_icao ?? route.callsign) !== asked) return null

  const stops = [route.origin, route.midpoint, route.destination].filter((stop) => stop != null)
  const airports = stops.map(readAirport).filter((airport) => airport !== null)
  const [first, last] = [airports.at(0), airports.at(-1)]
  // Some records wrongly start and end at the same airport.
  const isWhole = airports.length === stops.length && first?.code !== last?.code
  return {
    airline: readText(readRecord(route.airline)?.name),
    airports: isWhole ? airports : [],
  }
}

function readAirport(value: unknown): Airport | null {
  const airport = readRecord(value)
  // Some cities have their region after them in brackets, where the code will go.
  const city =
    readText(airport?.municipality)?.replace(/\s*\([^)]*\)$/, '') || readText(airport?.name)
  const code = readText(airport?.iata_code) ?? readText(airport?.icao_code)
  return city && code ? { city, code } : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const readRecord = (value: unknown) => (isRecord(value) ? value : null)

const readText = (value: unknown): string | null =>
  (typeof value === 'string' && value.trim()) || null
