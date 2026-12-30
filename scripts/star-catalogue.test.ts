import { expect, test } from 'vitest'
import { packStars, unpackStars } from '../src/data/catalogs/star-format.ts'
import { convertConstellations, convertStars, designate, nameStars } from './star-catalogue.ts'

const HEADER = '"id","hip","proper","ra","dec","mag","ci","dist","spect","hd","bayer","flam","con"'
const SUN = '0,,Sol,0.0,0.0,-26.7,0.656'
const NO_DETAILS = [null, null, null]

test('keeps stars to magnitude 6.5, the brightest first, without the Sun', () => {
  const stars = convertStars([
    HEADER,
    SUN,
    '1,1,"",2,10,6.5,0.5',
    '2,2,"",3,20,6.51,0.5',
    '3,3,Bright,12,-30,-1.25,1.5',
  ])
  expect(stars).toEqual([
    {
      name: 'Bright',
      rightAscension: 180,
      declination: -30,
      magnitude: -1.25,
      colourIndex: 1.5,
      details: NO_DETAILS,
    },
    {
      name: '',
      rightAscension: 30,
      declination: 10,
      magnitude: 6.5,
      colourIndex: 0.5,
      details: NO_DETAILS,
    },
  ])
})

test('leaves out companions whose light is already counted', () => {
  const stars = convertStars([
    HEADER,
    '1,1,A,2,10,1,0',
    '2,,A’s companion,2.0001,10.001,2,0',
    // Hipparcos lists these two apart, and nothing brighter is near the last.
    '3,3,Beside A,2.0001,10.002,3,0',
    '4,,Alone,8,10,4,0',
  ])
  expect(stars.map(({ name }) => name)).toEqual(['A', 'Beside A', 'Alone'])
})

test('gives a star of unknown colour a white one', () => {
  const [star] = convertStars([HEADER, '1,1,"",2,10,1,'])
  expect(star?.colourIndex).toBe(0.3)
})

const details = (row: string) => convertStars([HEADER, row])[0]?.details

test('keeps how far a star is, its type and what astronomers call it', () => {
  expect(details('1,1,Vega,18.6,38.8,0.03,0,7.6787,A0Vvar,172167,Alp,3,Lyr')).toEqual([
    25.04,
    'A0Vvar',
    'Alpha Lyrae',
  ])
  // Too far to measure, and a type that belongs to its companion.
  expect(details('1,1,"",2,10,5,0,100000,K0 comp,10180,,,Hyi')).toEqual([null, null, 'HD 10180'])
})

test.each([
  [{ bayer: 'Alp-1', flamsteed: '', constellation: 'Cen', draper: '1' }, 'Alpha¹ Centauri'],
  [{ bayer: '', flamsteed: '61', constellation: 'Cyg', draper: '1' }, '61 Cygni'],
  [{ bayer: '', flamsteed: '', constellation: 'Cyg', draper: '' }, null],
])('names a star as astronomers do: %j', (row, name) => {
  expect(designate(row)).toBe(name)
})

test('puts stars of the same brightness in the same order however they are listed', () => {
  const rows = ['1,1,A,2,10,1,0', '2,2,B,4,10,1,0', '3,3,C,6,10,1,0']
  expect(convertStars([HEADER, ...rows.toReversed()])).toEqual(convertStars([HEADER, ...rows]))
})

test('says which column is missing', () => {
  expect(() => convertStars(['id,hip', '1,1'])).toThrow('no column "proper"')
})

test('names the 100 brightest stars that have names', () => {
  const stars = Array.from({ length: 220 }, (_, index) => ({
    name: index % 2 ? `Star ${index}` : '',
    rightAscension: index,
    declination: 0,
    magnitude: index / 100,
    colourIndex: 0,
    details: [null, null, null] as const,
  }))
  const names = nameStars(stars)
  expect(names).toHaveLength(100)
  expect(names[0]).toEqual({ star: 1, name: 'Star 1' })
})

const star = (rightAscension: number, declination: number) => ({
  rightAscension,
  declination,
  magnitude: 1,
  colourIndex: 0,
})
const names = (id: string, name: string, rank: string, coordinates: number[]) => ({
  id,
  properties: { name, rank },
  geometry: { coordinates },
})
const lines = (id: string, ...coordinates: number[][][]) => ({ id, geometry: { coordinates } })

test('joins stars by their places in the list, with the best known constellation first', () => {
  const stars = [star(10, 10), star(20, 10), star(350, -5)]
  const found = convertConstellations(
    {
      features: [
        names('Ser', 'Serpens Caput', '3', [15, 12]),
        names('Ser', 'Serpens Cauda', '3', [-12, -5]),
        names('Ori', 'Orion', '1', [-11, -5]),
      ],
    },
    {
      features: [
        lines('Ser', [
          [10, 10],
          [20, 10],
        ]),
        lines('Ser', [
          [-10, -5],
          [10, 10],
        ]),
        lines('Ori', [
          // A little out, as a few in the real file are.
          [20.005, 10],
          [-10, -5],
        ]),
      ],
    },
    stars,
  )
  expect(found).toEqual([
    {
      id: 'Ori',
      name: 'Orion',
      labels: [{ text: 'Orion', rightAscension: 349, declination: -5 }],
      lines: [[1, 2]],
    },
    {
      id: 'Ser',
      name: 'Serpens',
      labels: [
        { text: 'Serpens Caput', rightAscension: 15, declination: 12 },
        { text: 'Serpens Cauda', rightAscension: 348, declination: -5 },
      ],
      lines: [
        [0, 1],
        [2, 0],
      ],
    },
  ])
})

test('refuses a line to somewhere with no star', () => {
  expect(() =>
    convertConstellations(
      { features: [names('Ori', 'Orion', '1', [0, 0])] },
      { features: [lines('Ori', [[-10, 5]])] },
      [star(10, 10)],
    ),
  ).toThrow('Ori has a line to 350, 5, but no star')
})

test('stars come back from the file as they went in', () => {
  const stars = [
    { rightAscension: 101.2872, declination: -16.7161, magnitude: -1.44, colourIndex: 0.01 },
    { rightAscension: 0, declination: 90, magnitude: 6.5, colourIndex: -0.27 },
    { rightAscension: 180, declination: -90, magnitude: 0, colourIndex: 3.33 },
  ]
  const bytes = packStars(stars)
  expect(bytes).toHaveLength(24)
  unpackStars(bytes).forEach((found, index) => {
    const original = stars[index]
    expect(Math.abs(found.rightAscension - (original?.rightAscension ?? NaN))).toBeLessThan(0.003)
    expect(Math.abs(found.declination - (original?.declination ?? NaN))).toBeLessThan(0.0015)
    expect(found.magnitude).toBe(original?.magnitude)
    expect(found.colourIndex).toBe(original?.colourIndex)
  })
})

test('a right ascension just short of 360 becomes 0', () => {
  const [found] = unpackStars(packStars([star(359.9999, 0)]))
  expect(found?.rightAscension).toBe(0)
})
