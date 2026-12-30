import { render } from '@testing-library/react'
import { createRef } from 'react'
import { PerspectiveCamera } from 'three'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { overlap, type Box } from './boxes.ts'
import { MovingLabelLayer, placeMovingLabels, type MovingLabel } from './MovingLabels.tsx'
import { pointCamera, toScene } from './scene-space.ts'

const SIZE = { width: 400, height: 800 }
const camera = new PerspectiveCamera(60, SIZE.width / SIZE.height, 0.1, 1000)
pointCamera(camera, { azimuth: 0, elevation: 30 }, 60)
camera.updateMatrixWorld()

beforeEach(() => {
  // jsdom lays nothing out.
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(50)
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(16)
})
afterEach(() => vi.restoreAllMocks())

function labelAt(name: string, azimuth: number, elevation: number, opacity = 1): MovingLabel {
  const object = { kind: 'aircraft', id: name, name } as const
  return { object, name, at: toScene({ azimuth, elevation }), opacity, clearance: 20 }
}

function setUp() {
  const ref = createRef<HTMLDivElement>()
  render(<MovingLabelLayer layer={ref} most={12} />)
  const layer = ref.current
  if (!layer) throw new Error('No layer')
  const place = (wanted: MovingLabel[], taken: Box[] = []) =>
    placeMovingLabels(layer, wanted, camera, SIZE, taken)
  const shown = () =>
    [...layer.children]
      .filter((element) => element instanceof HTMLElement)
      .filter(({ style }) => style.visibility === 'visible')
  return { place, shown }
}

test('a label goes just below its object, and fades with it', () => {
  const { place, shown } = setUp()
  const [box] = place([labelAt('EZY1', 0, 30, 0.5)])
  expect(box?.left).toBeCloseTo(175)
  expect(box?.top).toBeCloseTo(422)
  expect(shown().map(({ textContent, style }) => [textContent, style.opacity])).toEqual([
    ['EZY1', '0.5'],
  ])
})

test('labels never cover each other or what is there already', () => {
  const { place } = setUp()
  const [alone] = place([labelAt('EZY1', 0, 30)])
  if (!alone) throw new Error('No label')
  const boxes = place([labelAt('EZY1', 0, 30), labelAt('EZY2', 1, 30)], [alone])
  expect(boxes).toHaveLength(2)
  const all = [alone, ...boxes]
  all.forEach((a, index) => {
    for (const b of all.slice(index + 1)) expect(overlap(a, b)).toBe(false)
  })
})

test('a label that would run off the edge goes on another side', () => {
  const { place } = setUp()
  // Near the left edge, where a label below would be cut in half.
  const [box] = place([labelAt('EZY1', -15.5, 30)])
  expect(box?.left).toBeGreaterThanOrEqual(0)
})

test('a label stays in the same element while its object shows, and goes when it does', () => {
  const { place, shown } = setUp()
  place([labelAt('EZY1', 0, 30), labelAt('EZY2', 5, 40)])
  const element = shown().find(({ textContent }) => textContent === 'EZY2')
  place([labelAt('EZY2', 5, 40), labelAt('EZY3', 0, 20)])
  expect(shown().find(({ textContent }) => textContent === 'EZY2')).toBe(element)
  expect(shown()).toHaveLength(2)
  // Behind the view.
  place([labelAt('EZY2', 180, 40)])
  expect(shown()).toEqual([])
})

test('a second line says more, and is cleared when there is no more to say', () => {
  const { place, shown } = setUp()
  place([{ ...labelAt('ISS', 0, 30), detail: 'Hidden by daylight' }])
  expect([...(shown()[0]?.children ?? [])].map(({ textContent }) => textContent)).toEqual([
    'ISS',
    'Hidden by daylight',
  ])
  place([labelAt('ISS', 0, 30)])
  expect(shown()[0]?.textContent).toBe('ISS')
})
