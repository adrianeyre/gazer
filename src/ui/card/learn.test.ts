import { afterEach, describe, expect, test } from 'vitest'
import { SOLAR_BODIES } from '../../astro/orbits.ts'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import { CONSTELLATIONS } from '../../data/catalogs/constellations.ts'
import STAR_DETAILS from '../../data/catalogs/star-details.json'
import { NAMED_STARS, STARS } from '../../data/catalogs/stars.ts'
import { LOW_ORBIT } from '../../data/satellites/sightings.fixture.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { AIRCRAFT_TYPES } from '../../text/learn/aircraft.ts'
import { BODY_ARTICLES } from '../../text/learn/bodies.ts'
import { CONSTELLATION_NOTES } from '../../text/learn/constellations.ts'
import { SATELLITE_FAMILIES } from '../../text/learn/satellites.ts'
import { STAR_NOTES } from '../../text/learn/stars.ts'
import { findOrbitKind, findStarSize, formatBestMonth, nameColour, teach } from './learn.ts'

const TIME = new Date('2026-12-29T18:00:00Z')

afterEach(() => {
  useSettingsStore.getState().reset()
  useSatelliteStore.setState(useSatelliteStore.getInitialState())
  useAircraftStore.setState(useAircraftStore.getInitialState())
})

const learn = (object: SkyObject) => {
  const { paragraphs, numbers, parts, sources } = teach(object, TIME)
  return {
    paragraphs,
    sources,
    all: [...paragraphs, ...parts.map(({ words }) => words)].join(' '),
    numbers: Object.fromEntries(numbers.map(({ label, value }) => [label, value])),
    titles: parts.map(({ title }) => title),
  }
}
const star = (name: string): SkyObject => {
  const found = NAMED_STARS.find((one) => one.name === name)
  if (!found) throw new Error(`No star called ${name}`)
  return { kind: 'star', star: found.index }
}
const body = (name: (typeof SOLAR_BODIES)[number]): SkyObject =>
  name === 'Earth' ? { kind: 'earth' } : { kind: 'body', name }

describe('the Sun, the Moon and the planets', () => {
  test.each(SOLAR_BODIES)('%s has an article, numbers and sources', (name) => {
    const { paragraphs, numbers, titles, sources } = learn(body(name))
    expect(paragraphs).toHaveLength(1)
    expect(titles.length).toBeGreaterThanOrEqual(4)
    expect(new Set(titles).size).toBe(titles.length)
    expect(Object.keys(numbers).length).toBeGreaterThanOrEqual(5)
    expect(sources.length).toBeGreaterThan(0)
  })

  test('numbers are in the units that someone has chosen', () => {
    expect(learn(body('Mars')).numbers).toMatchObject({
      'Average temperature': '−65 °C',
      Gravity: '38% of the Earth’s',
      'One year': '687 Earth days',
    })
    expect(learn(body('Sun')).numbers.Gravity).toBe('28 times the Earth’s')
    useSettingsStore.getState().change({ units: 'imperial' })
    expect(learn(body('Mars')).numbers['Average temperature']).toBe('−85 °F')
    for (const name of SOLAR_BODIES) {
      expect(learn(body(name)).all).not.toMatch(/\d km\b|\d °C|\d metres/)
    }
  })

  test('the light of the Sun takes about 8 minutes', () => {
    expect(learn(body('Sun')).numbers['Its light takes']).toBe('8 minutes to reach us')
    expect(learn(body('Moon')).numbers['Its light takes']).toMatch(/^1\.[234] seconds/)
  })
})

const showSatellite = (name: string, path = LOW_ORBIT) => {
  const satellite = {
    name,
    catalogueNumber: 1,
    kind: 'otherSatellites' as const,
    isBright: true,
    fetchedAt: 0,
    path,
  }
  useSatelliteStore.setState({ satellites: new Map([[1, satellite]]) })
  return learn({ kind: 'satellite', catalogueNumber: 1 })
}

describe('satellites', () => {
  test('say what they are, and how they go round', () => {
    const { all, numbers } = showSatellite('HST')
    expect(all).toMatch(/Hubble/)
    expect(all).toMatch(/low Earth orbit/)
    expect(numbers).toMatchObject({
      Launched: '1998',
      'Goes round in': '93 minutes',
      'Laps a day': '15.5',
      'Lowest height': '413 km',
      'Tilt to the equator': '51.6°',
    })
  })

  test('one that nobody has written about still has something to say', () => {
    expect(showSatellite('OBJECT A').all).toMatch(/Almost every satellite has the same parts/)
  })

  test.each([
    [LOW_ORBIT, 'low'],
    [{ ...LOW_ORBIT, tiltDegrees: 98.2 }, 'polar'],
    [{ ...LOW_ORBIT, lowestKm: 20_180, highestKm: 20_190, periodMinutes: 718 }, 'middle'],
    [{ ...LOW_ORBIT, lowestKm: 35_780, highestKm: 35_790, periodMinutes: 1436 }, 'still'],
    [{ ...LOW_ORBIT, lowestKm: 600, highestKm: 39_700, periodMinutes: 718 }, 'stretched'],
  ] as const)('the sort of orbit: %j', (path, kind) => expect(findOrbitKind(path)).toBe(kind))
})

const showAircraft = (changes: Parameters<typeof makeAircraft>[0]) => {
  const aircraft = makeAircraft({ id: 'abc123', ...changes })
  useAircraftStore.setState({ tracks: updateTracks(new Map(), [aircraft], TIME.getTime()) })
  return learn({ kind: 'aircraft', id: 'abc123', name: 'BAW117' })
}

describe('aircraft', () => {
  test('say what model they are, and what they are doing', () => {
    const { all, numbers } = showAircraft({
      typeCode: 'A388',
      barometricAltitudeFeet: 38_000,
      verticalRateFeetPerMinute: 0,
    })
    expect(numbers).toMatchObject({
      Model: expect.stringMatching(/A380/),
      Engines: '4 jet engines',
      'Climbing or coming down': 'Staying level',
    })
    expect(all.length).toBeGreaterThan(100)
    expect(
      showAircraft({ typeCode: 'A388', verticalRateFeetPerMinute: 2000 }).numbers[
        'Climbing or coming down'
      ],
    ).toMatch(/^Up 610 m a minute$/)
  })

  test('one of an unknown type, or that has gone, says nothing that is made up', () => {
    expect(showAircraft({ typeCode: null }).numbers).not.toHaveProperty('Model')
    useAircraftStore.setState(useAircraftStore.getInitialState())
    expect(learn({ kind: 'aircraft', id: 'gone', name: 'X' }).paragraphs).toHaveLength(1)
  })
})

describe('stars', () => {
  test('there are details for every star, in the same order', () => {
    expect(STAR_DETAILS).toHaveLength(STARS.length)
    const { numbers } = learn(star('Sirius'))
    expect(numbers).toMatchObject({
      'Also called': 'Alpha Canis Majoris',
      'How far away': 'about 8.6 light-years',
    })
    // Published figures are 25 times the Sun, and 9,940 K, which is about 9,700 °C.
    expect(numbers['Gives off']).toMatch(/^about 2[1-6] times the Sun’s light$/)
  })

  test('near ones say when their light set out, and far ones only that it was long ago', () => {
    expect(learn(star('Vega')).all).toMatch(/2001/)
    expect(learn(star('Betelgeuse')).all).not.toMatch(/\b1[0-9]{3}\b(?! years)/)
    expect(learn(star('Betelgeuse')).numbers['Kind of star']).toBe('Supergiant')
  })

  test.each([
    ['G2V', 'dwarf'],
    ['K2III', 'giant'],
    ['M1-2Ia-Iab', 'supergiant'],
    ['F5IV-V', 'subgiant'],
    ['WC8', null],
    [null, null],
  ] as const)('the Roman number in %s', (spectrum, size) =>
    expect(findStarSize(spectrum)).toBe(size),
  )

  test('colours go from blue to red as stars get cooler', () => {
    expect([20_000, 9000, 6500, 5800, 4500, 3300].map(nameColour)).toEqual([
      'blue',
      'white',
      'cream',
      'yellow',
      'orange',
      'red',
    ])
  })
})

describe('constellations', () => {
  test('all 88 have a story, and together they fill the sky', () => {
    expect(CONSTELLATIONS).toHaveLength(88)
    for (const { id } of CONSTELLATIONS) {
      expect(learn({ kind: 'constellation', id }).paragraphs).toHaveLength(4)
    }
    const area = Object.values(CONSTELLATION_NOTES).reduce((sum, note) => sum + note.area, 0)
    expect(Math.abs(area - 41_253)).toBeLessThan(45)
  })

  test('Orion is best in winter, and Scorpius in summer', () => {
    expect(formatBestMonth(83)).toBe('January')
    expect(formatBestMonth(253)).toBe('July')
  })
})

describe('Kid mode', () => {
  test.each([
    ['a planet', body('Saturn')],
    ['a star', star('Sirius')],
    ['a constellation', { kind: 'constellation', id: 'Ori' } as const],
    ['a satellite', { kind: 'satellite', catalogueNumber: 1 } as const],
  ])('%s has only short words and few numbers', (_, object) => {
    const usual = learn(object)
    useSettingsStore.getState().change({ kidMode: true })
    const kid = learn(object)
    expect(kid.titles).toEqual([])
    expect(kid.paragraphs.length).toBeGreaterThan(0)
    expect(Object.keys(kid.numbers).length).toBeLessThanOrEqual(Object.keys(usual.numbers).length)
    expect(kid.numbers).not.toHaveProperty('Spectral type')
  })
})

test('every source can be opened, and none is there twice in an article', () => {
  for (const { sources } of [...Object.values(BODY_ARTICLES), ...SATELLITE_FAMILIES]) {
    expect(sources.length).toBeGreaterThan(0)
    for (const { url } of sources) expect(url).toMatch(/^https?:\/\/\S+$/)
    expect(new Set(sources.map(({ url }) => url)).size).toBe(sources.length)
  }
})

test('every note is about something that exists', () => {
  const names = new Set(NAMED_STARS.map(({ name }) => name))
  expect(Object.keys(STAR_NOTES).filter((name) => !names.has(name))).toEqual([])
  expect(Object.keys(CONSTELLATION_NOTES)).toHaveLength(88)
  for (const [code, { name, engines }] of AIRCRAFT_TYPES) {
    expect(code).toMatch(/^[A-Z][A-Z0-9]{1,3}$/)
    expect(name).not.toBe('')
    expect(engines).toBeGreaterThan(0)
  }
})
