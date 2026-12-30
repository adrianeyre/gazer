import { toRadians } from '../../astro/angles.ts'
import { distanceKm, EARTH_RADIUS_KM, KM_PER_NM } from '../../astro/great-circle.ts'
import { isOnEarth, type Position } from '../../astro/place.ts'
import type { AircraftRange } from './aircraft.ts'

declare const gridSquareBrand: unique symbol

/**
 * The identifier of a Grid Square, such as `629-797`: its row counted from the South Pole, then its
 * column counted east from the 180 degree line. It holds nothing finer than the square itself.
 */
export type GridSquare = string & { readonly [gridSquareBrand]: true }

/** How far from the Observer aircraft are shown in the Sky View. */
export const SKY_VIEW_RANGE_KM = 100

/** The widest radius AvioADSB accepts without a key, and the range of the Globe View. */
export const GLOBE_VIEW_RANGE_NM = 100

const EARTH_CIRCUMFERENCE_KM = 2 * Math.PI * EARTH_RADIUS_KM
export const SQUARE_WIDTH_KM = 25

// 800 rows of 0.225 degrees are each 25.02 km tall.
const ROWS = 800
const ROW_DEGREES = 180 / ROWS

// The Earth is not quite a sphere, which changes distances on this scale by less than this.
const RADIUS_MARGIN_KM = 1

const rowCentreLatitude = (row: number) => (row + 0.5) * ROW_DEGREES - 90

/** Rows nearer the poles have fewer columns, which keeps every square about as wide. */
function columnsInRow(row: number): number {
  const rowLengthKm = EARTH_CIRCUMFERENCE_KM * Math.cos(toRadians(rowCentreLatitude(row)))
  return Math.round(rowLengthKm / SQUARE_WIDTH_KM)
}

/** Turns an exact position into its Grid Square. Throws a RangeError if it is not on the Earth. */
export function toGridSquare(position: Position): GridSquare {
  // The message leaves the position out, in case it is logged.
  if (!isOnEarth(position)) {
    throw new RangeError('The position is not a valid latitude and longitude')
  }
  const { latitude, longitude } = position
  // The North Pole is the top edge of the last row.
  const row = Math.min(Math.floor((latitude + 90) / ROW_DEGREES), ROWS - 1)
  const columns = columnsInRow(row)
  // 180 degrees east is the same line as 180 degrees west, so it wraps round to the first column.
  const column = Math.floor(((longitude + 180) / 360) * columns) % columns
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the one place that makes them
  return `${row}-${column}` as GridSquare
}

/** Whether there is a Grid Square with this identifier. Use it to check anything received. */
export function isGridSquare(identifier: string): identifier is GridSquare {
  // Leading zeros are refused, so that each square has only one identifier.
  const match = /^(0|[1-9]\d{0,2})-(0|[1-9]\d{0,3})$/.exec(identifier)
  if (!match) return false
  const row = Number(match[1])
  return row < ROWS && Number(match[2]) < columnsInRow(row)
}

export function gridSquareCentre(square: GridSquare): Position {
  const [row = NaN, column = NaN] = square.split('-').map(Number)
  return {
    latitude: rowCentreLatitude(row),
    longitude: ((column + 0.5) / columnsInRow(row)) * 360 - 180,
  }
}

/**
 * The radius, in whole nautical miles, to search from the centre of a Grid Square. For the Sky View
 * it covers 100 km from anywhere in the square. For the Globe View it is the most AvioADSB allows,
 * so an Observer near the edge of the square misses a thin strip on the far side.
 */
export function queryRadiusNm(square: GridSquare, range: AircraftRange): number {
  if (range === 'globe') return GLOBE_VIEW_RANGE_NM

  const centre = gridSquareCentre(square)
  const halfWidth = 180 / columnsInRow(Number(square.split('-')[0]))
  // No point in a square is further from its centre than the corners on its longer edge.
  const centreToCornerKm = Math.max(
    ...[-0.5, 0.5].map((rows) =>
      distanceKm(centre, {
        latitude: centre.latitude + rows * ROW_DEGREES,
        longitude: centre.longitude + halfWidth,
      }),
    ),
  )
  return Math.ceil((SKY_VIEW_RANGE_KM + centreToCornerKm + RADIUS_MARGIN_KM) / KM_PER_NM)
}
