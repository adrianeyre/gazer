import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { PerspectiveCamera } from 'three'
import { describe, expect, test } from 'vitest'
import type { SkyDirection } from '../astro/sky-position.ts'
import { overlap, type Box } from './boxes.ts'
import { pointCamera, starsToScene } from './scene-space.ts'
import { fitNames, SKY_NAMES } from './sky-names.ts'
import { placeSkyNames, SkyNameLayer, type NameView } from './SkyNames.tsx'

const GREENWICH = { latitude: 51.4779, longitude: 0, heightKm: 0 }
const SYDNEY = { latitude: -33.87, longitude: 151.2, heightKm: 0.05 }
const NIGHT = new Date('2026-12-29T22:00:00Z')
const PHONE = { width: 390, height: 844 }
/** Orion, from Greenwich then. */
const ORION = { azimuth: 155, elevation: 42 }
const ORIONS_FEET = { azimuth: 158, elevation: 28 }

// jsdom lays nothing out, so these stand in for the sizes in a real browser.
const SIZES = SKY_NAMES.map(({ kind, text }) => ({
  width: text.length * (kind === 'star' ? 7 : 10),
  height: 16,
}))

function view(direction: SkyDirection, changes: Partial<NameView> = {}): NameView {
  const fieldOfView = changes.fieldOfView ?? 60
  const camera = new PerspectiveCamera(60, PHONE.width / PHONE.height, 0.1, 1000)
  pointCamera(camera, direction, fieldOfView)
  camera.updateMatrixWorld()
  return {
    turn: starsToScene(GREENWICH, NIGHT),
    camera,
    size: PHONE,
    fieldOfView,
    sunElevation: -40,
    isOn: { star: true, constellation: true },
    taken: [],
    ...changes,
  }
}

function renderLayer(): HTMLElement {
  const layer = createRef<HTMLDivElement>()
  render(<SkyNameLayer layer={layer} />)
  if (!layer.current) throw new Error('No layer')
  return layer.current
}

/** The names showing, with the part of the screen each covers. */
function shown(layer: HTMLElement): { text: string; box: Box }[] {
  return [...layer.children].flatMap((element, index) => {
    if (!(element instanceof HTMLElement) || element.style.visibility === 'hidden') return []
    const [, x, y] = /translate\((.+)px, (.+)px\)/.exec(element.style.transform) ?? []
    const { width, height } = SIZES[index] ?? { width: NaN, height: NaN }
    const box = {
      left: Number(x),
      right: Number(x) + width,
      top: Number(y),
      bottom: Number(y) + height,
    }
    return [{ text: element.textContent, box }]
  })
}

test('names the stars and constellations in view', () => {
  const layer = renderLayer()
  placeSkyNames(layer, SIZES, view(ORION))
  const names = shown(layer).map(({ text }) => text)
  expect(names).toEqual(expect.arrayContaining(['Orion', 'Betelgeuse', 'Rigel']))
  expect(names).not.toContain('Polaris')
})

test('star names and constellation names can each be switched off', () => {
  const layer = renderLayer()
  placeSkyNames(layer, SIZES, view(ORION, { isOn: { star: false, constellation: true } }))
  expect(screen.getByText('Orion')).toBeVisible()
  expect(screen.getByText('Betelgeuse')).not.toBeVisible()
  placeSkyNames(layer, SIZES, view(ORION, { isOn: { star: true, constellation: false } }))
  expect(screen.getByText('Orion')).not.toBeVisible()
  expect(screen.getByText('Betelgeuse')).toBeVisible()
})

test('on a phone, no name ever covers another, leaves the screen or covers what is taken', () => {
  const layer = renderLayer()
  const taken = [{ left: 100, right: 200, top: 300, bottom: 400 }]
  const everywhere = [GREENWICH, SYDNEY].flatMap((place) =>
    [10, 30, 60, 90].flatMap((fieldOfView) =>
      [0, 60, 120, 180, 240, 300].flatMap((azimuth) =>
        [0, 30, 60, 90].map((elevation) => ({ place, fieldOfView, azimuth, elevation })),
      ),
    ),
  )
  let most = 0
  for (const { place, fieldOfView, ...direction } of everywhere) {
    const turn = starsToScene(place, NIGHT)
    placeSkyNames(layer, SIZES, view(direction, { fieldOfView, turn, taken }))
    const boxes = shown(layer).map(({ box }) => box)
    most = Math.max(most, boxes.length)
    boxes.forEach((box, index) => {
      expect([...taken, ...boxes.slice(index + 1)].some((other) => overlap(box, other))).toBe(false)
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(PHONE.width)
    })
  }
  // Otherwise this would pass by showing nothing.
  expect(most).toBeGreaterThan(8)
})

test('nothing below the horizon has a name, and nor does anything without a place', () => {
  const layer = renderLayer()
  placeSkyNames(layer, SIZES, view({ azimuth: 160, elevation: -50 }))
  expect(shown(layer)).toEqual([])
  placeSkyNames(layer, SIZES, view(ORION, { turn: null }))
  expect(shown(layer)).toEqual([])
})

test('a wide view names fewer stars', () => {
  const layer = renderLayer()
  const isOn = { star: true, constellation: false }
  const isNamed = (text: string) => shown(layer).some((name) => name.text === text)
  placeSkyNames(layer, SIZES, view(ORIONS_FEET, { fieldOfView: 90, isOn }))
  expect([isNamed('Rigel'), isNamed('Saiph')]).toEqual([true, false])
  placeSkyNames(layer, SIZES, view(ORIONS_FEET, { fieldOfView: 40, isOn }))
  expect([isNamed('Rigel'), isNamed('Saiph')]).toEqual([true, true])
})

test('names are dimmer while what they name is not Visible', () => {
  const layer = renderLayer()
  placeSkyNames(layer, SIZES, view(ORION, { sunElevation: -40 }))
  expect(screen.getByText('Orion')).not.toHaveAttribute('data-dim')
  placeSkyNames(layer, SIZES, view(ORION, { sunElevation: 20 }))
  expect(screen.getByText('Orion')).toHaveAttribute('data-dim')
})

const box = (left: number): Box => ({ left, right: left + 10, top: 0, bottom: 10 })

describe('fitting names', () => {
  test('the first keeps its place, and the next moves or goes without', () => {
    expect(fitNames([[box(0)], [box(5), box(20)], [box(5)]], [])).toEqual([box(0), box(20), null])
  })

  test('nothing goes where something is already', () => {
    expect(fitNames([[box(0), box(10)]], [box(5)])).toEqual([null])
  })
})
