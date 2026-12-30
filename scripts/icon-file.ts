/** A picture for an icon file: its width and height, which are the same, and a PNG of it. */
export interface IconPicture {
  size: number
  png: Uint8Array
}

const HEADER_BYTES = 6
const ENTRY_BYTES = 16

/**
 * Puts PNG pictures in one `.ico` file, which older browsers, search engines and Windows ask for.
 * They choose the size that they need.
 */
export function makeIconFile(pictures: readonly IconPicture[]): Uint8Array {
  const start = HEADER_BYTES + ENTRY_BYTES * pictures.length
  const total = pictures.reduce((sum, { png }) => sum + png.length, start)
  const file = new Uint8Array(total)
  const view = new DataView(file.buffer)
  view.setUint16(2, 1, true)
  view.setUint16(4, pictures.length, true)

  let offset = start
  for (const [index, { size, png }] of pictures.entries()) {
    if (size > 256) throw new Error(`${size} pixels is too large for an icon file`)
    const entry = HEADER_BYTES + ENTRY_BYTES * index
    // One byte each, in which 0 means 256.
    view.setUint8(entry, size % 256)
    view.setUint8(entry + 1, size % 256)
    view.setUint16(entry + 4, 1, true)
    view.setUint16(entry + 6, 32, true)
    view.setUint32(entry + 8, png.length, true)
    view.setUint32(entry + 12, offset, true)
    file.set(png, offset)
    offset += png.length
  }
  return file
}
