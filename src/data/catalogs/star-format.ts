/*
 * The layout of `stars.bin`, shared by the script that writes it and the site that reads it. Each star
 * takes 8 bytes, as four 16-bit whole numbers with the low byte first: right ascension, declination,
 * magnitude, then colour. The brightest star comes first, and other files give a star by its place in
 * the list.
 */
export interface Star {
  /** J2000, in degrees: 0 up to, but not including, 360. */
  rightAscension: number
  /** J2000, in degrees. */
  declination: number
  /** How bright it looks. A lower number is brighter. */
  magnitude: number
  /** The B-V colour index: below 0 is blue, about 0.6 is like the Sun, and above 1.5 is orange or red. */
  colourIndex: number
}

const BYTES_PER_STAR = 8
/** These keep a position to within 0.003 degrees, which is under a pixel at the closest zoom. */
const RIGHT_ASCENSION_STEPS = 65_536 / 360
const DECLINATION_STEPS = 65_535 / 180

export function packStars(stars: readonly Star[]): Uint8Array<ArrayBuffer> {
  const view = new DataView(new ArrayBuffer(stars.length * BYTES_PER_STAR))
  stars.forEach(({ rightAscension, declination, magnitude, colourIndex }, index) => {
    const start = index * BYTES_PER_STAR
    // The last step before 360 can round up to it, which wraps to 0.
    view.setUint16(start, Math.round(rightAscension * RIGHT_ASCENSION_STEPS) % 65_536, true)
    view.setUint16(start + 2, Math.round((declination + 90) * DECLINATION_STEPS), true)
    view.setInt16(start + 4, Math.round(magnitude * 100), true)
    view.setInt16(start + 6, Math.round(colourIndex * 100), true)
  })
  return new Uint8Array(view.buffer)
}

export function unpackStars(bytes: Uint8Array): Star[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return Array.from({ length: bytes.byteLength / BYTES_PER_STAR }, (_, index) => {
    const start = index * BYTES_PER_STAR
    return {
      rightAscension: view.getUint16(start, true) / RIGHT_ASCENSION_STEPS,
      declination: view.getUint16(start + 2, true) / DECLINATION_STEPS - 90,
      magnitude: view.getInt16(start + 4, true) / 100,
      colourIndex: view.getInt16(start + 6, true) / 100,
    }
  })
}
