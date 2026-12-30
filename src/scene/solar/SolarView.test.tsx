import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { PerspectiveCamera, Vector3 } from 'three'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { SOLAR_BODIES, type SolarBody } from '../../astro/orbits.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useSolarStore, WHOLE_DISTANCE } from '../../store/solar-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { ObjectCard } from '../../ui/card/ObjectCard.tsx'
import { MenuControl } from '../../ui/menu/MenuControl.tsx'
import { showObject } from '../../ui/search/show-object.ts'
import { SolarControls } from '../../ui/SolarControls.tsx'
import { measureBodies, pointSolarCamera, seeBodies, type SeenBody } from './solar-camera.ts'
import { findModel, modelRadius } from './solar-model.ts'
import { SolarArea } from './SolarArea.tsx'
import { placeSolarLabels, SolarLabelLayer } from './SolarLabels.tsx'
import { flyPartWay, goToSolar, moveSolar } from './SolarMover.tsx'
import { pickInSolar } from './SolarView.tsx'

const NOW = Date.parse('2026-12-29T12:00:00Z')
const SIZE = { width: 1280, height: 800 }

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  useViewStore.getState().choose('solar')
})
afterEach(() => {
  act(() => {
    useSelectionStore.getState().clear()
    useViewStore.getState().choose('sky')
    useClockStore.getState().returnToLive()
    useLayerStore.setState(useLayerStore.getInitialState())
    useSolarStore.setState(useSolarStore.getInitialState())
  })
  vi.useRealTimers()
})

function look(size = SIZE): SeenBody[] {
  const { look: from, focus, offset, amount } = useSolarStore.getState()
  const camera = new PerspectiveCamera()
  pointSolarCamera(camera, from, size)
  const model = findModel(currentTime(), amount)
  const middle = model[focus].at.clone().add(offset)
  return seeBodies(measureBodies(model, middle, amount, camera, size), camera, size)
}
const find = (name: SolarBody) => look().find((body) => body.name === name)

/** Does at once what the view would take a second or so to do. */
const arrive = () => act(() => void moveSolar(true))

const toScale = () => {
  useSolarStore.getState().chooseScale('true')
  arrive()
}

function pickAt(tap: { x: number; y: number }, reach?: number) {
  const area = document.createElement('div')
  Object.defineProperties(area, {
    clientWidth: { value: SIZE.width },
    clientHeight: { value: SIZE.height },
  })
  pickInSolar(area, tap, reach)
  return useSelectionStore.getState().selected
}

describe('at first', () => {
  test.each([SIZE, { width: 390, height: 844 }, { width: 844, height: 390 }])(
    'every planet is on a screen of $width by $height, and large enough to see',
    (size) => {
      const seen = look(size)
      const names = seen.map(({ name }) => name)
      // The Moon may be behind the Earth.
      expect(names).toEqual(expect.arrayContaining(SOLAR_BODIES.filter((name) => name !== 'Moon')))
      expect(seen.every(({ needsRing }) => !needsRing)).toBe(true)
    },
  )
})

describe('the true scale', () => {
  test('puts a ring around each planet that is too small to see', () => {
    toScale()
    const seen = look()
    expect(seen.map(({ name }) => name)).toEqual(expect.arrayContaining([...SOLAR_BODIES]))
    expect(seen.every(({ needsRing }) => needsRing)).toBe(true)
  })

  test.each(SOLAR_BODIES)('going to %s makes it large and puts it in the middle', (name) => {
    toScale()
    goToSolar(name)
    arrive()
    const body = find(name)
    expect(body?.x).toBeCloseTo(640)
    expect(body?.y).toBeCloseTo(400)
    expect(body?.needsRing).toBe(false)
    expect(body?.radiusPixels).toBeGreaterThan(80)
  })
})

describe('changing the scale', () => {
  test('happens bit by bit, and can turn back half way', () => {
    useSolarStore.getState().chooseScale('true')
    vi.setSystemTime(NOW + 600)
    expect(moveSolar(false)).toBe(true)
    expect(useSolarStore.getState().amount).toBeCloseTo(0.5)
    useSolarStore.getState().chooseScale('readable')
    moveSolar(false)
    expect(useSolarStore.getState().amount).toBeCloseTo(0.5)
    vi.setSystemTime(NOW + 5000)
    expect(moveSolar(false)).toBe(false)
    expect(useSolarStore.getState().amount).toBe(0)
  })

  test('happens at once when motion is reduced', () => {
    useSolarStore.getState().chooseScale('true')
    expect(moveSolar(true)).toBe(false)
    expect(useSolarStore.getState()).toMatchObject({ amount: 1, scaleChange: null })
  })

  test('never leaves the view inside a planet that has grown', () => {
    toScale()
    goToSolar('Jupiter')
    arrive()
    useSolarStore.getState().chooseScale('readable')
    arrive()
    expect(useSolarStore.getState().look.distance).toBeGreaterThan(2 * modelRadius('Jupiter', 0))
  })
})

describe('flying', () => {
  test('backs away before it crosses, and then closes in', () => {
    const flight = { startedAt: 0, offset: new Vector3(1, 0, 0), from: 1e-4, to: 1e-5 }
    const way = [0, 0.2, 0.4, 0.6, 0.8, 1].map((done) => flyPartWay(flight, done))
    expect(way[0]).toEqual({ distance: 1e-4, offset: flight.offset })
    expect(way[1]?.offset).toEqual(flight.offset)
    expect(way.at(-1)?.distance).toBeCloseTo(1e-5, 10)
    expect(way.at(-1)?.offset.length()).toBeCloseTo(0, 15)
    // Where it is going never leaves the view on the way in.
    for (const { distance, offset } of way.slice(3)) {
      expect(offset.length()).toBeLessThanOrEqual(distance)
    }
  })

  test('takes a moment, or none when motion is reduced', () => {
    goToSolar('Mars')
    vi.setSystemTime(NOW + 700)
    expect(moveSolar(false)).toBe(true)
    expect(useSolarStore.getState().offset.length()).toBeGreaterThan(0)
    expect(moveSolar(true)).toBe(false)
    expect(useSolarStore.getState()).toMatchObject({ focus: 'Mars', flight: null })
    goToSolar('everything')
    arrive()
    expect(useSolarStore.getState()).toMatchObject({ focus: 'Sun' })
    expect(useSolarStore.getState().look.distance).toBeCloseTo(WHOLE_DISTANCE)
  })
})

describe('picking something out', () => {
  test.each(['readable', 'true'] as const)('a tap on Saturn opens its card, %s', (scale) => {
    if (scale === 'true') toScale()
    const at = find('Saturn')
    expect(at && pickAt(at)).toEqual({ kind: 'body', name: 'Saturn' })
  })

  test('a tap on the Earth does too, and one on nothing does not', () => {
    expect(pickAt({ x: 5, y: 5 })).toBeNull()
    const at = find('Earth')
    expect(at && pickAt(at)).toEqual({ kind: 'earth' })
  })

  test('something behind the Sun cannot be tapped or named', () => {
    // From just outside the Sun's edge, on the far side from Mercury.
    const { x, z } = findModel(new Date(NOW), 0).Mercury.at
    const azimuth = (Math.atan2(-x, -z) * 180) / Math.PI
    useSolarStore.setState({ look: { azimuth, elevation: 0, distance: 3 } })
    expect(find('Mercury')).toBeUndefined()
    expect(pickAt({ x: 640, y: 400 })).toEqual({ kind: 'body', name: 'Sun' })
  })
})

test('it can be turned and zoomed with the keyboard, within limits', async () => {
  const user = userEvent.setup()
  render(<SolarArea onPick={pickInSolar}>{null}</SolarArea>)
  await user.tab()
  expect(screen.getByRole('application', { name: /^Solar system/ })).toHaveFocus()
  const before = useSolarStore.getState().look
  await user.keyboard('{ArrowRight}{ArrowUp}')
  expect(useSolarStore.getState().look).toMatchObject({
    azimuth: before.azimuth + 10,
    elevation: before.elevation + 10,
  })
  await user.keyboard('{+}')
  expect(useSolarStore.getState().look.distance).toBeCloseTo(before.distance / 1.25)
  act(() => useSolarStore.getState().zoomBy(1e9))
  expect(useSolarStore.getState().look.distance).toBeCloseTo(3 * modelRadius('Sun', 0))
  act(() => useSolarStore.getState().turnBy(0, 500))
  expect(useSolarStore.getState().look.elevation).toBe(90)
})

test('moving the clock moves the planets', () => {
  const before = find('Mars')
  useClockStore.getState().jump(new Date('1900-01-01T00:00:00Z'))
  const long = find('Mars')
  expect(
    Math.hypot((before?.x ?? 0) - (long?.x ?? 0), (before?.y ?? 0) - (long?.y ?? 0)),
  ).toBeGreaterThan(20)
})

test('names and rings follow the filters and the selection', () => {
  const layer = createRef<HTMLDivElement>()
  render(<SolarLabelLayer layer={layer} />)
  if (!layer.current) throw new Error('No layer')
  const ring = () => layer.current?.querySelector('[data-ring="Mars"]')
  placeSolarLabels(layer.current, look(), true, 'Mars')
  expect(screen.getByText('Mars')).toBeVisible()
  expect(ring()).not.toBeVisible()
  expect(layer.current.querySelector('[data-selection]')).toBeVisible()

  toScale()
  placeSolarLabels(layer.current, look(), false, null)
  expect(screen.getByText('Mars')).not.toBeVisible()
  expect(ring()).toBeVisible()
  expect(layer.current.querySelector('[data-selection]')).not.toBeVisible()
})

describe('the controls', () => {
  test('start with the readable scale, and say what is not real', async () => {
    const user = userEvent.setup()
    render(<SolarControls />)
    expect(screen.getByRole('radio', { name: 'Readable' })).toBeChecked()
    expect(screen.getByText('Sizes and distances are not real.')).toBeVisible()
    await user.click(screen.getByRole('radio', { name: 'To scale' }))
    expect(useSolarStore.getState().scale).toBe('true')
    expect(screen.queryByText('Sizes and distances are not real.')).not.toBeInTheDocument()
    expect(screen.getByText(/A ring marks what is too small to see/)).toBeVisible()
  })

  test('“Go to” opens the card of what is chosen, with only the keyboard', async () => {
    const user = userEvent.setup()
    render(
      <>
        <SolarControls />
        <ObjectCard />
      </>,
    )
    const button = screen.getByRole('button', { name: 'Go to' })
    button.focus()
    await user.keyboard('{Enter}')
    const list = screen.getByRole('list')
    expect(
      within(list)
        .getAllByRole('button')
        .map((one) => one.textContent),
    ).toEqual(['All the orbits', ...SOLAR_BODIES])
    within(list).getByRole('button', { name: 'Earth' }).focus()
    await user.keyboard('{Enter}')
    expect(list).not.toBeInTheDocument()
    expect(useSolarStore.getState().focus).toBe('Earth')
    expect(screen.getByRole('region', { name: 'Earth' })).toHaveFocus()
    expect(screen.getByText('The planet you are on.')).toBeVisible()
    expect(screen.getByText('147.1 million km')).toBeVisible()
  })

  test('the only filter is for names', async () => {
    const user = userEvent.setup()
    render(<MenuControl />)
    await user.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('group', { name: 'Show in the solar system' })).toBeVisible()
    const names = screen.getAllByRole('checkbox').map((box) => box.closest('label')?.textContent)
    expect(names).toEqual([
      'Labels',
      'Red night theme',
      'Kid mode',
      'Reduced motion',
      'Performance mode',
    ])
  })
})

test('search goes to a planet here, and to the sky for a star', () => {
  showObject({ kind: 'body', name: 'Neptune' })
  expect(useViewStore.getState().view).toBe('solar')
  expect(useSolarStore.getState().focus).toBe('Neptune')
  showObject({ kind: 'star', star: 0 })
  expect(useViewStore.getState().view).toBe('sky')
  // The Earth is nowhere else.
  showObject({ kind: 'earth' })
  expect(useViewStore.getState().view).toBe('solar')
  expect(useSolarStore.getState().focus).toBe('Earth')
})
