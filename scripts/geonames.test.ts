import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { expect, test } from 'vitest'
import { capitalNumbers, convertCities } from './geonames.ts'

/** A row of cities15000.txt, whose columns are in the GeoNames readme. */
function city(id: number, name: string, changes: Record<number, string> = {}): string {
  const fields: string[] = Array.from({ length: 19 }, () => '')
  Object.assign(fields, { 0: String(id), 1: name, 4: '50.12345', 5: '-1.98765', 7: 'PPL', 8: 'DE' })
  Object.assign(fields, { 10: '07', 14: '20000', 16: '58', 17: 'Europe/Berlin' }, changes)
  return fields.join('\t')
}

const otherName = (id: number, language: string, name: string, flags = ['', '', '', '']) =>
  ['1', id, language, name, ...flags].join('\t')

const convert = async (cities: string[], otherNames: string[] = [], capitals: string[] = []) =>
  convertCities({
    capitals: new Set(capitals),
    // Everything south of the equator, as if only the globe knew whose it is.
    landAt: ({ latitude }) => (latitude < 0 ? 'somaliland' : null),
    cities,
    otherNames,
    regions: ['DE.07\tNorth Rhine-Westphalia\tNorth Rhine-Westphalia\t1'],
    countries: [
      '# comment',
      ['DE', ...Array.from({ length: 14 }, () => ''), 'de-AT,en'].join('\t'),
    ],
  })

test('writes a short line for each city, the largest first', async () => {
  expect(await convert([city(1, 'Bonn'), city(2, 'Köln', { 14: '900000' })])).toBe(
    [
      'Köln\t\tNorth Rhine-Westphalia\tDE\t50.12\t-1.99\t58\t2\t900000\tEurope/Berlin',
      'Bonn\t\tNorth Rhine-Westphalia\tDE\t50.12\t-1.99\t58\t1\t20000',
      '',
    ].join('\n'),
  )
})

test('leaves out parts of cities and places that have gone', async () => {
  const gone = ['PPLX', 'PPLH', 'PPLQ', 'PPLW'].map((code, index) => city(index, code, { 7: code }))
  expect(await convert([...gone, city(9, 'Bonn')])).toMatch(/^Bonn\t[^\n]*\n$/)
})

test('copes with an unknown region and height', async () => {
  expect(await convert([city(1, 'Bonn', { 10: '00', 16: '-9999' })])).toBe(
    'Bonn\t\t\tDE\t50.12\t-1.99\t0\t1\t20000\tEurope/Berlin\n',
  )
})

test('keeps current names in English and the main language that search differently', async () => {
  const names = [
    otherName(1, 'en', 'Cologne'),
    otherName(1, 'de', 'Koeln'),
    otherName(1, 'de', 'KÖLN'), // the same to a search
    otherName(1, 'fr', 'Cologne-sur-Rhin'),
    otherName(1, 'link', 'https://example.org'),
    otherName(1, 'de', 'Кёльн'), // cannot be typed on a Latin keyboard
    otherName(1, 'en', 'Old Town', ['', '', '1', '']),
    otherName(1, 'de', 'Colonia', ['', '', '', '1']),
    otherName(2, 'en', 'Somewhere else'),
  ]
  const [line = ''] = (await convert([city(1, 'Köln')], names)).split('\n')
  expect(line.split('\t')[1]).toBe('Cologne|Koeln')
})

test('says where look-alikes are, and drops a city listed twice', async () => {
  const list = await convert([
    city(1, 'Bonn', { 14: '3' }),
    city(2, 'Bonn', { 4: '-51', 5: '7', 14: '2' }),
    city(3, 'Bonn', { 14: '1' }),
  ])
  expect(
    list
      .trimEnd()
      .split('\n')
      .map((line) => line.split('\t')[2]),
  ).toEqual([
    'North Rhine-Westphalia (50.1° N, 2.0° W)',
    'North Rhine-Westphalia (51.0° S, 7.0° E)',
  ])
})

/** The columns that were added after the height. */
const extras = (list: string) =>
  list
    .slice(0, -1)
    .split('\n')
    .map((line) => line.split('\t').slice(7))

test('gives each city its number, its population if it is known, and a zone only if it differs', async () => {
  const list = await convert([
    city(2867714, 'Munich', { 14: '1260391' }),
    city(36, 'Büsingen', { 14: '1500', 17: 'Europe/Busingen' }),
    city(37, 'Somewhere', { 14: '0' }),
  ])
  expect(extras(list)).toEqual([
    ['1pgqq', '1260391', 'Europe/Berlin'],
    ['10', '1500', 'Europe/Busingen'],
    ['11'],
  ])
})

test('marks the Capitals in the facts, whatever GeoNames says, and keeps them all', async () => {
  const list = await convert(
    [
      city(1, 'Bonn', { 7: 'PPLG' }),
      city(2, 'Berlin', { 7: 'PPLA' }),
      city(3, 'Old Town', { 7: 'PPLX' }),
    ],
    [],
    ['2', '3'],
  )
  expect(extras(list).map((fields) => fields[3])).toEqual([undefined, 'C', 'C'])
})

test('stops if a Capital is missing', async () => {
  await expect(convert([city(1, 'Bonn')], [], ['99'])).rejects.toThrow('Not in GeoNames: 99')
})

test('goes by the globe for the lands that ADR-0009 sees otherwise, and by GeoNames for the rest', async () => {
  const south = { 4: '-5' }
  const list = await convert([
    city(1, 'Hargeysa', { ...south, 8: 'SO', 14: '5' }),
    city(2, 'Mogadishu', { 8: 'SO', 14: '4' }),
    city(3, 'Bonn', { ...south, 14: '3' }),
    // Listed by hand.
    city(8199394, 'Ariel', { 8: 'IL', 14: '2' }),
  ])
  expect(extras(list).map((fields) => fields[4])).toEqual([
    'somaliland',
    undefined,
    undefined,
    'PS',
  ])
})

test('a main town is not a Capital, and one without a number cannot be marked', () => {
  const land = { areaKm2: 1, timeZones: [], neighbours: [] }
  const lands = {
    ZA: {
      ...land,
      capitals: [
        { name: 'Pretoria', geonameId: 1 },
        { name: 'Cape Town', geonameId: 2 },
      ],
    },
    EH: { ...land, capitals: [{ name: 'Laayoune', role: 'mainTown' as const, geonameId: 3 }] },
    XX: { ...land, capitals: [{ name: 'Nowhere' }] },
    AQ: land,
  }
  expect(capitalNumbers({ lands })).toEqual(new Set(['1', '2']))
})

test('the list is at most 0.9 MB gzipped', () => {
  expect(gzipSync(readFileSync('src/data/cities/cities.txt')).length).toBeLessThanOrEqual(900_000)
})
