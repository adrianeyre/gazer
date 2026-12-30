/** A point on the Earth, in degrees: north and east are positive. */
export interface Position {
  latitude: number
  longitude: number
}

/** Where the Observer stands. */
export interface Place extends Position {
  heightKm: number
}

/** Whether these are a real latitude and longitude. NaN is not. */
export function isOnEarth({ latitude, longitude }: Position): boolean {
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
}
