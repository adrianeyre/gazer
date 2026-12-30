import { expect, test } from 'vitest'
import { findShape } from './aircraft-shape.ts'

test.each([
  ['narrowbody', 'A320 A20N A21N B738 B38M B752 BCS3 MD83'],
  ['widebody', 'A333 A359 A388 B744 B77W B789 B78X MD11'],
  ['regional', 'E190 E75L CRJ9 AT76 DH8D SF34 GL7T C56X CL35 LJ45'],
  ['light', 'C152 C172 P28A SR22 DA42 BE30 PC12 EV97 GLID'],
  ['helicopter', 'R22 R44 R66 EC35 A139 S92 H60 B06'],
  ['generic', 'ZZZZ XXXX F16 EUFI'],
])('%s: %s', (shape, codes) => {
  for (const typeCode of codes.split(' ')) {
    expect({ typeCode, shape: findShape({ typeCode, category: null }) }).toEqual({
      typeCode,
      shape,
    })
  }
})

test.each([
  ['A1', 'light'],
  ['A3', 'narrowbody'],
  ['A5', 'widebody'],
  ['A7', 'helicopter'],
  ['B2', 'generic'],
  [null, 'generic'],
])('an unknown type in category %s is drawn as %s', (category, shape) => {
  expect(findShape({ typeCode: null, category })).toBe(shape)
  expect(findShape({ typeCode: 'XXXX', category })).toBe(shape)
})

test('a known type counts for more than a category', () => {
  expect(findShape({ typeCode: 'R44', category: 'A1' })).toBe('helicopter')
})
