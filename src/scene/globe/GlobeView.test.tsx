import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { readLandMap } from '../../data/landmarks/shapes.fixture.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { GlobeView } from './GlobeView.tsx'

// Drawing needs a real browser, and `e2e` has one.
vi.mock('../SceneCanvas.tsx', () => ({ SceneCanvas: () => null }))
vi.mock('./useEarthMaps.ts', () => ({ useEarthMaps: () => ({ hasFailed: false }) }))

const map = readLandMap()
const [WIDTH, HEIGHT] = [1000, 800]
const MIDDLE = { clientX: WIDTH / 2, clientY: HEIGHT / 2, pointerId: 1, isPrimary: true }

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')))
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(HEIGHT)
  HTMLElement.prototype.setPointerCapture = () => {}
  HTMLElement.prototype.hasPointerCapture = () => false
  useViewStore.getState().choose('globe')
  useLandmarkStore.setState({ map })
})
afterEach(() => {
  act(() => {
    useSelectionStore.getState().clear()
    useViewStore.getState().choose('sky')
    useLandmarkStore.setState(useLandmarkStore.getInitialState())
    useGlobeStore.setState(useGlobeStore.getInitialState())
    useLayerStore.setState(useLayerStore.getInitialState())
  })
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const picked = () => useLandmarkStore.getState().picked
const lookAt = (latitude: number, longitude: number, altitude: number) =>
  act(() => useGlobeStore.getState().lookAt({ latitude, longitude, altitude }))
const globe = () => screen.getByRole('application')

test('Enter picks the land in the middle, or its continent from far out', async () => {
  render(<GlobeView />)
  lookAt(47, 2.5, 0.5)
  act(() => globe().focus())
  await userEvent.keyboard('{Enter}')
  expect(picked()).toBe('FR')
  lookAt(47, 2.5, 3)
  await userEvent.keyboard('{Enter}')
  expect(picked()).toBe('europe')
})

test('a tap picks a land, and the open sea picks nothing', () => {
  render(<GlobeView />)
  lookAt(-29.6, 28.2, 0.3)
  fireEvent.pointerDown(globe(), MIDDLE)
  fireEvent.pointerUp(globe(), MIDDLE)
  expect(picked()).toBe('LS')
  act(() => useLandmarkStore.getState().clear())
  lookAt(35, -40, 0.3)
  fireEvent.pointerDown(globe(), MIDDLE)
  fireEvent.pointerUp(globe(), MIDDLE)
  expect(picked()).toBeNull()
})

test('the land under the mouse is pointed at until the mouse leaves', () => {
  render(<GlobeView />)
  lookAt(47, 2.5, 0.5)
  fireEvent.pointerMove(globe(), { ...MIDDLE, pointerType: 'mouse' })
  expect(useLandmarkStore.getState().pointed).toBe('FR')
  expect(picked()).toBeNull()
  fireEvent.pointerLeave(globe(), { ...MIDDLE, pointerType: 'mouse' })
  expect(useLandmarkStore.getState().pointed).toBeNull()
})

test('if the borders cannot be loaded, it says so and the globe still turns', async () => {
  useLandmarkStore.setState({ map: null })
  render(<GlobeView />)
  expect(await screen.findByText(/borders and names of countries couldn’t be loaded/)).toBeVisible()
  const before = useGlobeStore.getState().look
  act(() => globe().focus())
  await userEvent.keyboard('{ArrowRight}')
  expect(useGlobeStore.getState().look).not.toEqual(before)
  await userEvent.keyboard('{Enter}')
  expect(picked()).toBeNull()
})
