import { describe, expect, test } from 'vitest'
import { angleBetween, type Equatorial } from '../../astro/sky-position.ts'
import { CONSTELLATIONS } from './constellations.ts'
import { NAMED_STARS, starAt, STARS } from './stars.ts'

const toDirection = ({ rightAscension, declination }: Equatorial) => ({
  azimuth: rightAscension,
  elevation: declination,
})
const apart = (a: Equatorial, b: Equatorial) => angleBetween(toDirection(a), toDirection(b))

describe('stars', () => {
  // From the International Astronomical Union's list of star names, which is a separate source:
  // https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt, read on 2026-12-29.
  test.each([
    ['Sirius', 101.287155, -16.716116, -1.45],
    ['Polaris', 37.954561, 89.264109, 2.13],
    ['Betelgeuse', 88.792939, 7.407064, 0.45],
  ])('%s has the right position and brightness', (name, rightAscension, declination, magnitude) => {
    const star = NAMED_STARS.find((named) => named.name === name)
    if (!star) throw new Error(`No ${name}`)
    expect(apart(star, { rightAscension, declination })).toBeLessThan(0.005)
    // Polaris and Betelgeuse vary, so sources differ a little.
    expect(Math.abs(star.magnitude - magnitude)).toBeLessThan(0.2)
  })

  test('go down to about magnitude 6.5, the brightest first', () => {
    const magnitudes = STARS.map(({ magnitude }) => magnitude)
    expect(magnitudes).toEqual(magnitudes.toSorted((a, b) => a - b))
    expect(magnitudes.at(-1)).toBe(6.5)
    // The Yale Bright Star Catalogue, which goes to about the same limit, has 9,095.
    expect(STARS.length).toBeGreaterThan(8500)
    expect(STARS.length).toBeLessThan(9200)
  })

  test('include no companion that would make a bright star brighter', () => {
    const capella = NAMED_STARS.find(({ name }) => name === 'Capella')
    if (!capella) throw new Error('No Capella')
    expect(STARS.filter((star) => apart(star, capella) < 0.1)).toHaveLength(1)
  })

  test('the 100 brightest with names have different ones', () => {
    expect(new Set(NAMED_STARS.map(({ name }) => name)).size).toBe(100)
  })

  test('there is none past the end', () => {
    expect(() => starAt(STARS.length)).toThrow('no star')
  })
})

const constellation = (id: string) => {
  const found = CONSTELLATIONS.find((item) => item.id === id)
  if (!found) throw new Error(`No ${id}`)
  return found
}
const namesJoined = (id: string) =>
  constellation(id).lines.map((line) =>
    line.flatMap(
      (star) => NAMED_STARS.find((named) => apart(named, starAt(star)) === 0)?.name ?? [],
    ),
  )

describe('constellations', () => {
  test('there are 88, each with its own three letters', () => {
    expect(new Set(CONSTELLATIONS.map(({ id }) => id)).size).toBe(88)
    for (const { id, name } of CONSTELLATIONS) {
      expect(id).toMatch(/^[A-Z][A-Za-z]{2}$/)
      expect(name).not.toBe('')
    }
  })

  test('every line joins at least two different stars that exist', () => {
    for (const { lines } of CONSTELLATIONS) {
      expect(lines.length).toBeGreaterThan(0)
      for (const line of lines) {
        expect(line.length).toBeGreaterThan(1)
        line.forEach((star, index) => {
          expect(STARS[star]).toBeDefined()
          expect(star).not.toBe(line[index - 1])
        })
      }
    }
  })

  test('no line goes far across the sky, as one to a wrong star would', () => {
    for (const { lines } of CONSTELLATIONS) {
      for (const line of lines) {
        line.slice(1).forEach((star, index) => {
          // The longest, in Carina, runs from Canopus.
          expect(apart(starAt(line[index] ?? NaN), starAt(star))).toBeLessThan(26)
        })
      }
    }
  })

  test('the right stars are joined', () => {
    expect(namesJoined('Ori').join()).toMatch(/Alnitak,Alnilam,Mintaka|Mintaka,Alnilam,Alnitak/)
    expect(namesJoined('CMi').flat().toSorted()).toEqual(['Procyon'])
    const plough = namesJoined('UMa').flat()
    for (const name of ['Dubhe', 'Merak', 'Phecda', 'Alioth', 'Mizar', 'Alkaid']) {
      expect(plough).toContain(name)
    }
  })

  test('each name is near its own stars', () => {
    for (const { labels, lines } of CONSTELLATIONS) {
      for (const label of labels) {
        const nearest = Math.min(...lines.flat().map((star) => apart(label, starAt(star))))
        expect(nearest).toBeLessThan(8)
      }
    }
  })

  test('Serpens is one constellation in two parts', () => {
    const { name, labels } = constellation('Ser')
    expect(name).toBe('Serpens')
    expect(labels.map(({ text }) => text)).toEqual(['Serpens Caput', 'Serpens Cauda'])
  })
})
