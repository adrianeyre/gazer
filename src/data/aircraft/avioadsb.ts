import { fetchFromSource } from '../source.ts'
import type { AircraftProvider } from './provider.ts'
import { parseReadsbResponse } from './readsb.ts'

const TIMEOUT_MS = 10_000

/**
 * https://avioadsb.org/docs. Without a key, each network may make 1 request every 10 seconds and 100
 * a day, within 100 nautical miles of a point. Keep it off the public site until it agrees (#18).
 */
export const avioAdsb: AircraftProvider = {
  name: 'AvioADSB',
  shortestIntervalMs: 10_000,
  async fetchAircraft({ latitude, longitude, radiusNm }) {
    const { text, ...quota } = await fetchFromSource(
      `https://avioadsb.org/v1/point/${latitude.toFixed(4)}/${longitude.toFixed(4)}/${radiusNm}`,
      { timeoutMs: TIMEOUT_MS },
    )
    return { aircraft: parseReadsbResponse(text), ...quota }
  },
}
