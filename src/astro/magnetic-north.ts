import { magvar } from 'magvar'
import type { Place } from './place.ts'

/**
 * How far magnetic north is to the east of true north, in degrees, from the World Magnetic Model.
 * Add it to a compass reading to measure from true north. `date` is when the compass was read, which
 * is always now, whatever the Observer's time. The model covers 2025 to 2029, and drifts after that.
 */
export function magneticDeclination({ latitude, longitude, heightKm }: Place, date: Date): number {
  return magvar(latitude, longitude, heightKm, date)
}
