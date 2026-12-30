import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import type { SatelliteKind } from '../data/satellites/satellite-kind.ts'
import type { SkyObject } from '../scene/sky-object.ts'
import { LOW_ORBIT } from '../data/satellites/sightings.fixture.ts'
import { isShown, recallLayers, useLayerStore } from './layer-store.ts'
import { useSatelliteStore } from './satellite-store.ts'
import { useSelectionStore } from './selection-store.ts'

const OBJECTS = {
  aircraft: { kind: 'aircraft', id: 'abc123', name: 'BAW123' },
  satellites: { kind: 'satellite', catalogueNumber: 25544 },
  planets: { kind: 'body', name: 'Mars' },
  stars: { kind: 'star', star: 0 },
  constellations: { kind: 'constellation', id: 'Ori' },
} satisfies Record<string, SkyObject>
const LAYERS = ['aircraft', 'satellites', 'planets', 'stars', 'constellations'] as const

const layers = () => useLayerStore.getState()

beforeEach(() => {
  localStorage.clear()
  useLayerStore.setState(useLayerStore.getInitialState())
  useSelectionStore.getState().clear()
})

describe.each(LAYERS)('switching off %s', (layer) => {
  const object = OBJECTS[layer]

  test('closes the card of one of them, and of nothing else', () => {
    useSelectionStore.getState().select(object)
    layers().toggle(layer)
    expect(useSelectionStore.getState().selected).toBeNull()

    useSelectionStore.getState().select({ kind: 'body', name: 'Moon' })
    layers().toggle(layer)
    layers().toggle(layer)
    expect(useSelectionStore.getState().selected).not.toBeNull()
  })

  test('is remembered on this device', () => {
    layers().toggle(layer)
    expect(recallLayers()).toEqual({ ...recallLayers(), [layer]: false })
  })

  test('is undone by revealing one of them', () => {
    layers().toggle(layer)
    expect(isShown(object, layers())).toBe(false)
    layers().reveal(object)
    expect(isShown(object, layers())).toBe(true)
    expect(recallLayers()[layer]).toBe(true)
  })
})

test('a constellation with neither lines nor a name is hidden', () => {
  const orion = OBJECTS.constellations
  layers().toggle('constellationLines')
  expect(isShown(orion, layers())).toBe(true)
  layers().toggle('labels')
  expect(isShown(orion, layers())).toBe(false)
  layers().reveal(orion)
  expect(isShown(orion, layers())).toBe(true)
})

test.each(['nonsense', 'null', '7', '{"stars":"no","colour":true}'])(
  'unusable remembered choices (%s) count as none',
  (text) => {
    const atFirst = recallLayers()
    localStorage.setItem('gazer:layers', text)
    expect(recallLayers()).toEqual(atFirst)
  },
)

const known = (kind: SatelliteKind, catalogueNumber: number) =>
  [
    catalogueNumber,
    { name: 'One', catalogueNumber, kind, isBright: false, fetchedAt: 0, path: LOW_ORBIT },
  ] as const

describe('a group of satellites', () => {
  const STARLINK = { kind: 'satellite', catalogueNumber: 44_714 } as const

  beforeEach(() =>
    useSatelliteStore.setState({
      satellites: new Map([known('starlink', 44_714), known('spaceStations', 25_544)]),
    }),
  )
  afterEach(() => useSatelliteStore.setState(useSatelliteStore.getInitialState()))

  test('can be switched off by itself, which closes the card of one of them', () => {
    useSelectionStore.getState().select(STARLINK)
    layers().toggle('weather')
    expect(useSelectionStore.getState().selected).toEqual(STARLINK)
    layers().toggle('starlink')
    expect(useSelectionStore.getState().selected).toBeNull()
    expect(isShown(STARLINK, layers())).toBe(false)
    expect(isShown(OBJECTS.satellites, layers())).toBe(true)
    expect(recallLayers()).toMatchObject({ starlink: false, spaceStations: true })
  })

  test('comes back, with all satellites, when one of them is revealed', () => {
    layers().toggle('starlink')
    layers().toggle('weather')
    layers().toggle('satellites')
    layers().reveal(STARLINK)
    expect(layers()).toMatchObject({ satellites: true, starlink: true, weather: false })
  })
})
