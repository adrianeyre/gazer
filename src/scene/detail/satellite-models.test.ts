import { Box3, Mesh, Vector3 } from 'three'
import { describe, expect, test } from 'vitest'
import { buildSatellite } from './build-satellite.ts'
import { fitModel } from './load-model.ts'
import { chooseModel, type BuiltModel } from './satellite-models.ts'

test.each([
  ['ISS', 'spaceStations', 'iss', true],
  ['Tiangong', 'spaceStations', 'tiangong', true],
  ['HST', 'otherSatellites', 'hubble', true],
  ['STARLINK-1008', 'starlink', 'starlink', true],
  ['NAVSTAR 80 (USA 309)', 'navigation', 'navigation', false],
  ['NOAA 20 (JPSS-1)', 'weather', 'npp', true],
  ['METEOR-M2 3', 'weather', 'observer', false],
  ['SL-16 R/B', 'otherSatellites', 'rocket', false],
  // A piece of a satellite is not the satellite.
  ['STARLINK-1008 DEB', 'starlink', 'debris', false],
  ['INTELSAT 35E', 'otherSatellites', 'ssl1300', false],
  ['OBJECT A', 'otherSatellites', 'satellite', false],
] as const)('%s is shown as it is, or as others like it', (name, kind, model, isExact) => {
  expect(chooseModel(name, kind)).toEqual({ model, isExact })
})

describe.each([
  'tiangong',
  'starlink',
  'navigation',
  'observer',
  'rocket',
  'debris',
  'satellite',
] as const satisfies readonly BuiltModel[])('the %s that is built', (name) => {
  test('is solid, in the middle, and as large as every other', () => {
    const model = fitModel(buildSatellite(name))
    model.updateMatrixWorld(true)
    let parts = 0
    let furthest = 0
    model.traverse((part) => {
      if (!(part instanceof Mesh)) return
      parts += 1
      expect(part.castShadow).toBe(true)
      const at = part.geometry.getAttribute('position')
      for (let index = 0; index < at.count; index += 1) {
        const point = new Vector3().fromBufferAttribute(at, index).applyMatrix4(part.matrixWorld)
        expect(Number.isFinite(point.length())).toBe(true)
        furthest = Math.max(furthest, point.length())
      }
    })
    expect(parts).toBeGreaterThan(0)
    expect(furthest).toBeGreaterThan(0.95)
    expect(furthest).toBeLessThan(1.02)
    expect(new Box3().setFromObject(model).getCenter(new Vector3()).length()).toBeLessThan(0.05)
  })
})
