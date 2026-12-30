import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { makeIconFile } from './icon-file.ts'

test('an icon file says where each picture is, and holds them unchanged', () => {
  const small = Uint8Array.of(1, 2, 3)
  const large = Uint8Array.of(4, 5)
  const file = makeIconFile([
    { size: 16, png: small },
    { size: 256, png: large },
  ])
  const view = new DataView(file.buffer)
  expect([view.getUint16(0, true), view.getUint16(2, true), view.getUint16(4, true)]).toEqual([
    0, 1, 2,
  ])
  expect(view.getUint8(6)).toBe(16)
  // 256 does not fit in a byte.
  expect(view.getUint8(22)).toBe(0)
  const at = view.getUint32(18, true)
  expect(file.slice(at, at + view.getUint32(14, true))).toEqual(small)
  expect(file.slice(view.getUint32(34, true))).toEqual(large)
  expect(() => makeIconFile([{ size: 512, png: small }])).toThrow(/too large/)
})

test('the icon of the site has the three sizes that browsers and Windows ask for', () => {
  const file = readFileSync('public/favicon.ico')
  expect(file.readUInt16LE(4)).toBe(3)
  expect([6, 22, 38].map((at) => file.readUInt8(at))).toEqual([16, 32, 48])
})
