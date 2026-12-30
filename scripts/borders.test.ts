import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import {
  continentAt,
  isIn,
  landAt,
  makeLandMap,
  type LandMap,
  type LandShape,
} from '../src/data/landmarks/land-map.ts'
import { CONTINENTS, COUNTRIES, findLandmark, LANDS } from '../src/data/landmarks/landmarks.ts'
import { packShapes, unpackShapes, type Shapes } from '../src/data/landmarks/shape-format.ts'
import { convertBorders } from './borders.ts'
import UNITED_NATIONS from './united-nations.fixture.json' with { type: 'json' }

const PACKED = readFileSync('src/data/landmarks/shapes.bin')
const shapes = unpackShapes(new Uint8Array(PACKED).buffer)
const map = makeLandMap(shapes)
const at = (latitude: number, longitude: number) => landAt(map, { latitude, longitude })

describe('the list of Countries and Territories', () => {
  /** What Gazer calls a member of the United Nations, where its list says something else. */
  const CALLED: Record<string, string> = {
    'Bahamas (The)': 'The Bahamas',
    'Bolivia (Plurinational State of)': 'Bolivia',
    'Brunei Darussalam': 'Brunei',
    "China (the People's Republic of)": 'China',
    Congo: 'Republic of the Congo',
    "Côte D'Ivoire": 'Côte d’Ivoire',
    "Democratic People's Republic of Korea": 'North Korea',
    'Democratic Republic of the Congo': 'DR Congo',
    'Gambia (Republic of The)': 'The Gambia',
    'Guinea Bissau': 'Guinea-Bissau',
    'Iran (Islamic Republic of)': 'Iran',
    'Lao People’s Democratic Republic': 'Laos',
    'Micronesia (Federated States of)': 'Micronesia',
    Naoero: 'Naoero (Nauru)',
    'Netherlands (Kingdom of the)': 'Netherlands',
    'Republic of Korea': 'South Korea',
    'Republic of Moldova': 'Moldova',
    'Russian Federation': 'Russia',
    'Sao Tome and Principe': 'São Tomé and Príncipe',
    'Syrian Arab Republic': 'Syria',
    'United Kingdom of Great Britain and Northern Ireland': 'United Kingdom',
    'United Republic of Tanzania': 'Tanzania',
    'United States of America': 'United States',
    'Venezuela, Bolivarian Republic of': 'Venezuela',
    'Viet Nam': 'Vietnam',
  }

  test('has the members of the United Nations, Palestine and Vatican City as Countries, and no others', () => {
    expect(UNITED_NATIONS).toHaveLength(193)
    expect(COUNTRIES.map(({ name }) => name).toSorted()).toEqual(
      [
        ...UNITED_NATIONS.map((name) => CALLED[name] ?? name),
        'Palestine',
        'Vatican City',
      ].toSorted(),
    )
  })

  test.each([
    ['TW', 'Taiwan'],
    ['XK', 'Kosovo'],
    ['EH', 'Western Sahara'],
    ['GL', 'Greenland'],
  ])('%s is a Territory', (id, name) => {
    expect(findLandmark(id)).toMatchObject({ kind: 'territory', name })
  })

  test('says of every Territory which Country it belongs to, or that its status is disputed', () => {
    const owners = LANDS.flatMap((land) =>
      land.kind === 'territory' && land.tie !== 'disputed' ? [findLandmark(land.of)?.kind] : [],
    )
    expect(new Set(owners)).toEqual(new Set(['country']))
    const disputed = LANDS.filter((land) => land.kind === 'territory' && land.of === null)
    expect(disputed.map(({ id }) => id).toSorted()).toEqual(
      ['EH', 'FK', 'GS', 'IO', 'TW', 'XK', 'YT', 'northern-cyprus', 'somaliland'].toSorted(),
    )
  })

  test('gives each its own identity, and one of seven continents or two different ones', () => {
    const ids = [...CONTINENTS, ...LANDS].map(({ id }) => id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(CONTINENTS).toHaveLength(7)
    for (const { continent, alsoIn } of LANDS) {
      expect(CONTINENTS.some(({ id }) => id === continent)).toBe(true)
      expect(alsoIn).not.toBe(continent)
    }
    expect(findLandmark('RU')).toMatchObject({ continent: 'europe', alsoIn: 'asia' })
    expect(findLandmark('EG')).toMatchObject({ continent: 'africa', alsoIn: 'asia' })
  })

  test('has Antarctica only as a continent', () => {
    expect(findLandmark('antarctica')?.kind).toBe('continent')
    expect(LANDS.filter(({ continent }) => continent === 'antarctica')).toEqual([])
    expect(at(-85, 100)).toBe('antarctica')
  })
})

/** Whether a name is well away from what it names. */
const isFar = ({ label, rings }: LandShape) =>
  !rings.some(
    ({ bounds: { west, east, south, north } }) =>
      label.longitude > west - 0.3 &&
      label.longitude < east + 0.3 &&
      label.latitude > south - 0.3 &&
      label.latitude < north + 0.3,
  )

const sizeOf = (id: string) => map.shapes.get(id)?.size ?? NaN

/** Whether the borders between two lands are disputed. */
const between = (a: string, b: string) => {
  const linesOf = (id: string) =>
    new Set(
      shapes.pieces
        .filter(({ land }) => land === id)
        .flatMap(({ rings }) => rings.flat().map((line) => (line < 0 ? ~line : line))),
    )
  const both = [...linesOf(a).intersection(linesOf(b))]
  expect(both.length).toBeGreaterThan(0)
  expect(shapes.borders).toEqual(expect.arrayContaining(both))
  return both.map((line) => shapes.disputed.includes(line))
}

describe('the shapes that ship', () => {
  test('are at most 500 kB, and hold every land and continent', () => {
    expect(PACKED.length).toBeLessThanOrEqual(500_000)
    expect([...map.shapes.keys()].toSorted()).toEqual(
      [...CONTINENTS, ...LANDS].map(({ id }) => id).toSorted(),
    )
  })

  test.each([
    ['Paris', 48.85, 2.35, 'FR', 'europe'],
    ['Cayenne', 4.7, -52.4, 'GF', 'south-america'],
    ['Maseru, inside South Africa', -29.6, 28.2, 'LS', 'africa'],
    ['San Marino, inside Italy', 43.94, 12.45, 'SM', 'europe'],
    ['Simferopol', 44.95, 34.1, 'UA', 'europe'],
    ['the Golan Heights', 33, 35.75, 'SY', 'asia'],
    ['Dakhla', 23.9, -15.75, 'EH', 'africa'],
    ['the east of Western Sahara', 26.7, -10, 'EH', 'africa'],
    ['Marrakesh', 31.63, -8, 'MA', 'africa'],
    ['Pristina', 42.66, 21.17, 'XK', 'europe'],
    ['Taipei', 25, 121.5, 'TW', 'asia'],
    ['Moscow', 55.7, 37.6, 'RU', 'europe'],
    ['Vladivostok', 43.2, 132, 'RU', 'asia'],
    ['Hawaii', 19.6, -155.5, 'US', 'oceania'],
    ['the middle of the Atlantic', 30, -40, null, null],
    ['the North Pole', 90, 0, null, null],
  ])('%s is in the right place', (_, latitude, longitude, land, continent) => {
    expect(at(latitude, longitude)).toBe(land)
    expect(continentAt(map, { latitude, longitude })).toBe(continent)
  })

  test('go on past the 180 degree line, without an edge along it', () => {
    // Both are in Chukotka.
    expect(at(66.5, 179.9)).toBe('RU')
    expect(at(66.5, -179.9)).toBe('RU')
    for (const id of ['RU', 'FJ', 'antarctica']) {
      const outline = map.shapes.get(id)?.outline ?? []
      const sides = outline.flatMap((line) =>
        Array.from({ length: line.length / 2 - 1 }, (__, index) =>
          line.slice(index * 2, index * 2 + 4),
        ),
      )
      expect(sides.length).toBeGreaterThan(5)
      expect(
        sides.filter(([x1 = 0, , x2 = 0]) => Math.abs(x1) === 180 && Math.abs(x2) === 180),
      ).toEqual([])
      expect(sides.filter(([, y1 = 0, , y2 = 0]) => y1 === -90 && y2 === -90)).toEqual([])
    }
  })

  test('have the name of each land on it or right beside it', () => {
    expect([...map.shapes.values()].filter(isFar).map(({ id }) => id)).toEqual([])
  })

  test('put larger lands before smaller ones', () => {
    expect(sizeOf('RU')).toBeGreaterThan(sizeOf('CA'))
    expect(sizeOf('FR')).toBeGreaterThan(sizeOf('ES'))
    expect(sizeOf('MC')).toBeGreaterThan(sizeOf('VA'))
  })

  test.each([
    ['XK', 'RS'],
    ['EH', 'MA'],
    ['somaliland', 'SO'],
    ['northern-cyprus', 'CY'],
    ['IL', 'SY'],
    ['IL', 'PS'],
    ['KP', 'KR'],
  ])('mark the border of %s with %s as disputed', (a, b) => {
    expect(between(a, b)).not.toContain(false)
  })

  test.each([
    ['FR', 'ES'],
    ['XK', 'AL'],
    ['US', 'CA'],
  ])('do not mark the border of %s with %s', (a, b) => {
    expect(between(a, b)).not.toContain(true)
  })
})

/** A square with its corner at a place, as Natural Earth would have it. */
const square = (west: number, south: number, size = 1) => [
  [
    [west, south],
    [west + size, south],
    [west + size, south + size],
    [west, south + size],
    [west, south],
  ],
]
const collect = (features: unknown[]) => JSON.stringify({ features })
const unit = (code: string, iso: string, coordinates: unknown) => ({
  properties: { SU_A3: code, ISO_A2_EH: iso, NAME: code },
  geometry: { type: 'Polygon', coordinates },
})

const convert = (subunits: unknown[]) =>
  convertBorders({
    subunits: collect(subunits),
    borders: collect([
      {
        properties: { FEATURECLA: 'International' },
        geometry: { type: 'LineString', coordinates: [] },
      },
    ]),
    disputedAreas: collect([
      { properties: { BRK_A3: 'B16' }, geometry: { type: 'Polygon', coordinates: square(1, 0) } },
      {
        properties: { BRK_A3: 'B19' },
        geometry: { type: 'Polygon', coordinates: square(10, 0) },
      },
    ]),
  })

describe('the conversion', () => {
  test('refuses a land that the list does not have, or a file that is not what it expects', () => {
    expect(() => convert([unit('XXX', 'ZZ', square(0, 0))])).toThrow(
      'XXX (XXX) is not in landmarks.ts',
    )
    expect(() =>
      convert([
        unit('ISR', 'IL', [
          [
            [0, 0],
            [1, 400],
          ],
        ]),
      ]),
    ).toThrow('not on the Earth')
    expect(() => convertBorders({ subunits: '{}', borders: '{}', disputedAreas: '{}' })).toThrow(
      'no features',
    )
  })

  test('refuses files that lack a land of the list', () => {
    const units = [
      unit('ISR', 'IL', [
        [
          [0, 0],
          [1, 0],
          [2, 0],
          [2, 1],
          [1, 1],
          [0, 1],
          [0, 0],
        ],
      ]),
      unit('MAR', 'MA', square(10, 0)),
      unit('SAH', 'EH', square(11, 0)),
    ]
    expect(() => convert(units)).toThrow('No shape for')
  })
})

describe('the packed file', () => {
  const SHAPES: Shapes = {
    lines: [
      [179.5, 10, 180, 10.001, 180, 12],
      [180, 12, 178, 11, 179.5, 10],
      [178.5, 10.9, 179.5, 10.9, 179.5, 11.2, 178.5, 10.9],
    ],
    borders: [0],
    disputed: [0],
    pieces: [
      { land: 'FJ', continent: 'oceania', rings: [[0, 1], [2]] },
      { land: 'TV', continent: 'oceania', rings: [[~2]] },
    ],
    labels: { FJ: [179, 11.5], TV: [179.2, 11], oceania: [136, -25] },
  }

  test('gives back what went in', () => {
    expect(unpackShapes(new Uint8Array(packShapes(SHAPES)).buffer)).toEqual(SHAPES)
  })

  test('is refused if it is cut short', () => {
    const packed = packShapes(SHAPES)
    expect(() => unpackShapes(new Uint8Array(packed.slice(0, -3)).buffer)).toThrow(RangeError)
  })

  test('a land in a hole of another is found, and the one around it is not', () => {
    const small: LandMap = makeLandMap(SHAPES)
    const inside = { latitude: 11, longitude: 179.3 }
    const beside = { latitude: 11.5, longitude: 179.5 }
    expect(landAt(small, inside)).toBe('TV')
    expect(landAt(small, beside)).toBe('FJ')
    // The continent has both, with no hole where they meet.
    const oceania = small.shapes.get('oceania')
    if (!oceania) throw new Error('There is no Oceania')
    expect(isIn(oceania, inside)).toBe(true)
    expect(oceania.outline.flat()).not.toContain(10.9)
  })
})
