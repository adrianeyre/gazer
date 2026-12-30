import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { PerspectiveCamera } from 'three'
import { describe, expect, test } from 'vitest'
import type { SkyDirection } from '../astro/sky-position.ts'
import { placeLabels } from './body-labels.ts'
import { BodyLabelLayer, placeBodyLabels } from './BodyLabels.tsx'
import { pointCamera } from './scene-space.ts'
import { findBodies } from './sky-bodies.ts'

const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const SIZE = { width: 800, height: 600 }

function cameraFacing(direction: SkyDirection) {
  const camera = new PerspectiveCamera(60, SIZE.width / SIZE.height, 0.1, 1000)
  pointCamera(camera, direction, 60)
  camera.updateMatrixWorld()
  return camera
}

function renderLayer(): HTMLElement {
  const layer = createRef<HTMLDivElement>()
  render(<BodyLabelLayer layer={layer} />)
  if (!layer.current) throw new Error('No layer')
  return layer.current
}

const labelOf = (name: string) => screen.getByText(name).parentElement

test('at noon, Jupiter is labelled with why it cannot be seen, and the Sun with only its name', () => {
  const layer = renderLayer()
  const bodies = findBodies(GREENWICH, new Date('2026-06-21T12:00:00Z'))

  placeBodyLabels(layer, bodies, () => 10, cameraFacing(bodies.Jupiter.position), SIZE)
  expect(labelOf('Jupiter')).toBeVisible()
  expect(labelOf('Jupiter')).toHaveTextContent('JupiterHidden by daylight')
  // Centred on Jupiter, and 10 pixels above it.
  expect(labelOf('Jupiter')?.style.transform).toMatch(/^translate\(400(\.\d+)?px, 290(\.\d+)?px\)/)

  placeBodyLabels(layer, bodies, () => 10, cameraFacing(bodies.Sun.position), SIZE)
  expect(labelOf('Sun')).toBeVisible()
  expect(labelOf('Sun')?.textContent).toBe('Sun')
})

test('nothing below the horizon or out of view has a label', () => {
  const layer = renderLayer()
  const bodies = findBodies(GREENWICH, new Date('2024-01-18T17:00:00Z'))
  expect(bodies.Sun.position.elevation).toBeLessThan(0)
  placeBodyLabels(layer, bodies, () => 10, cameraFacing(bodies.Sun.position), SIZE)
  expect(labelOf('Sun')).not.toBeVisible()

  const { azimuth, elevation } = bodies.Jupiter.position
  const behind = { azimuth: azimuth + 180, elevation: -elevation }
  placeBodyLabels(layer, bodies, () => 10, cameraFacing(behind), SIZE)
  expect(labelOf('Jupiter')).not.toBeVisible()
})

test('labels go away with the place', () => {
  const layer = renderLayer()
  const bodies = findBodies(GREENWICH, new Date('2026-06-21T12:00:00Z'))
  const camera = cameraFacing(bodies.Sun.position)
  placeBodyLabels(layer, bodies, () => 10, camera, SIZE)
  placeBodyLabels(layer, null, () => 10, camera, SIZE)
  expect(labelOf('Sun')).not.toBeVisible()
})

const item = (x: number, y: number, height = 20) => ({ x, y, clearance: 10, width: 60, height })

describe('placing labels', () => {
  test('each goes just above its object when there is room', () => {
    expect(placeLabels([item(0, 100), item(60, 100), item(0, 200)])).toEqual([70, 70, 170])
  })

  test('one that would cover another object goes below its own', () => {
    // The second object is where the first label would be.
    expect(placeLabels([item(0, 100), item(5, 80)])).toEqual([110, 50])
  })

  test('nothing is ever covered, however crowded', () => {
    const items = Array.from({ length: 7 }, (_, index) =>
      item((index * 37) % 90, 200 + ((index * 53) % 40), index % 2 ? 20 : 36),
    )
    const tops = placeLabels(items)
    const labels = items.map(({ x, height }, index) => {
      const top = tops[index] ?? NaN
      return { left: x - 30, right: x + 30, top, bottom: top + height }
    })
    const objects = items.map(({ x, y }) => ({
      left: x - 10,
      right: x + 10,
      top: y - 10,
      bottom: y + 10,
    }))
    labels.forEach((label, index) => {
      for (const other of [...labels.slice(index + 1), ...objects]) {
        const isBeside = label.left >= other.right || other.left >= label.right
        const isClear = label.top >= other.bottom || other.top >= label.bottom
        expect(isBeside || isClear).toBe(true)
      }
    })
  })
})
