import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { updateTracks } from '../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../data/aircraft/aircraft.fixture.ts'
import { lookFor, placeToGlobe } from '../scene/globe/globe-space.ts'
import { useAimStore } from '../store/aim-store.ts'
import { useAircraftStore } from '../store/aircraft-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useGlobeStore } from '../store/globe-store.ts'
import { recallLayers, useLayerStore } from '../store/layer-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { ISS, showStations, whenIss } from '../store/satellites.fixture.ts'
import { useViewStore } from '../store/view-store.ts'
import { AircraftStatus } from './AircraftStatus.tsx'
import { ObjectCard } from './card/ObjectCard.tsx'
import { GlobeHome } from './GlobeHome.tsx'
import { MenuControl } from './menu/MenuControl.tsx'
import { showObject } from './search/show-object.ts'
import { ViewSwitcher } from './ViewSwitcher.tsx'

const NOW = Date.parse('2026-12-29T12:00:00Z')
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
const PLANE = { kind: 'aircraft', id: 'abc123', name: 'BAW123' } as const

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  useObserverStore.getState().choosePlace(GREENWICH)
  useViewStore.getState().choose('globe')
})
afterEach(() => {
  act(() => {
    useAimStore.getState().stop()
    useSelectionStore.getState().clear()
    useViewStore.getState().choose('sky')
    useClockStore.getState().returnToLive()
    useObserverStore.getState().forgetPlace()
    useLayerStore.setState(useLayerStore.getInitialState())
    useAircraftStore.setState(useAircraftStore.getInitialState())
    useGlobeStore.setState(useGlobeStore.getInitialState())
  })
  vi.useRealTimers()
})

/** One plane about 150 km north, which is too far for the Sky View. */
const showPlane = (answeredRange: 'sky' | 'globe' = 'globe') =>
  useAircraftStore.setState({
    tracks: updateTracks(new Map(), [makeAircraft({ latitude: 52.83 })], Date.now()),
    answeredAt: Date.now(),
    answeredRange,
  })

test('switching view with the keyboard keeps the clock, the filters and the selection', async () => {
  const user = userEvent.setup()
  useViewStore.getState().choose('sky')
  useClockStore.getState().jump(new Date('2026-07-01T00:00:00Z'))
  useClockStore.getState().pause()
  useLayerStore.getState().toggle('labels')
  useSelectionStore.getState().select(ISS)
  const before = [useClockStore, useLayerStore, useSelectionStore].map((store) => store.getState())

  render(<ViewSwitcher />)
  expect(screen.getByRole('group', { name: 'View' })).toBeVisible()
  await user.tab()
  expect(screen.getByRole('radio', { name: 'Sky' })).toHaveFocus()
  await user.keyboard('{ArrowRight}')
  expect(screen.getByRole('radio', { name: 'Globe' })).toBeChecked()
  expect(useViewStore.getState().view).toBe('globe')
  await user.click(screen.getByRole('radio', { name: 'Sky' }))
  expect(useViewStore.getState().view).toBe('sky')
  const after = [useClockStore, useLayerStore, useSelectionStore].map((store) => store.getState())
  expect(after).toEqual(before)
})

test('the status counts the planes in range, and says that others are not shown', async () => {
  const user = userEvent.setup()
  showPlane()
  render(<AircraftStatus />)
  await user.click(screen.getByRole('button', { name: 'Status: 1 plane in range' }))
  expect(screen.getByText(/within about 185 km.*inside the ring/)).toBeVisible()

  act(() => useAircraftStore.setState({ tracks: new Map() }))
  expect(screen.getByRole('button', { name: 'Status: No planes in range' })).toBeVisible()
  expect(screen.getByText(/There are no planes within about 185 km/)).toBeVisible()
  act(() => useClockStore.getState().pause())
  expect(screen.getByRole('button', { name: 'Status: Planes are live only' })).toBeVisible()
})

test('the status is still looking while only the sky’s smaller range is known', () => {
  showPlane('sky')
  render(<AircraftStatus />)
  expect(screen.getByRole('button', { name: /Looking for planes/ })).toBeVisible()
})

test('a plane has the same card as in the sky, however far away it is', () => {
  showPlane()
  render(<ObjectCard />)
  act(() => useSelectionStore.getState().select(PLANE))
  expect(screen.getByText('10,700 m')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Follow' })).toBeVisible()
  // The sky goes no further than 100 km.
  act(() => useViewStore.getState().choose('sky'))
  expect(screen.getByText(/over 100 km away/)).toBeVisible()
})

test('a satellite can be followed even below the horizon, and its track is explained', async () => {
  const time = whenIss(false, GREENWICH, NOW)
  vi.setSystemTime(time)
  const stop = await showStations(NOW)
  render(<ObjectCard />)
  act(() => useSelectionStore.getState().select(ISS))
  expect(screen.getByText('Not overhead at the moment.')).toBeVisible()
  expect(screen.getByText(/solid for its next orbit/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Follow' })).toBeVisible()
  act(() => useViewStore.getState().choose('sky'))
  expect(screen.queryByText(/solid for its next orbit/)).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Follow' })).not.toBeInTheDocument()
  act(stop)
})

test('the filters are only those that change the globe', async () => {
  const user = userEvent.setup()
  showPlane()
  render(<MenuControl />)
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  expect(screen.getByRole('group', { name: 'Show on the globe' })).toBeVisible()
  const names = screen.getAllByRole('checkbox').map((box) => box.closest('label')?.textContent)
  expect(names).toEqual([
    'Planes, 1 in range',
    'Satellites, 0 in orbit',
    'Borders',
    'Country names',
    'Cities',
    'Labels',
    'Space stations, 0 in orbit',
    'Starlink, 0 in orbit',
    'Navigation, 0 in orbit',
    'Weather, 0 in orbit',
    'Other satellites, 0 in orbit',
    'Full catalogue, 2.6 MB download',
    'Red night theme',
    'Kid mode',
    'Reduced motion',
    'Performance mode',
  ])
})

test('borders and country names are remembered, and need the labels', async () => {
  const user = userEvent.setup()
  render(<MenuControl />)
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  const borders = screen.getByRole('checkbox', { name: 'Borders' })
  const names = screen.getByRole('checkbox', { name: 'Country names' })
  expect(borders).toBeChecked()
  expect(names).toBeChecked()
  await user.click(borders)
  await user.click(names)
  expect(recallLayers()).toMatchObject({ borders: false, countryNames: false })
  await user.click(screen.getByRole('checkbox', { name: 'Labels' }))
  expect(names).toBeDisabled()
  act(() => useLayerStore.getState().reset())
  expect(borders).toBeChecked()
  expect(names).toBeChecked()
  expect(recallLayers()).toMatchObject({ borders: true, countryNames: true, labels: true })
})

test('search turns the globe to a plane, but goes to the sky for a planet', () => {
  showPlane()
  showObject(PLANE)
  expect(useViewStore.getState().view).toBe('globe')
  const { turn } = useGlobeStore.getState()
  expect(turn?.to).toMatchObject({ longitude: expect.closeTo(0) })
  showObject({ kind: 'body', name: 'Jupiter' })
  expect(useViewStore.getState().view).toBe('sky')
  expect(useSelectionStore.getState().selected).toEqual({ kind: 'body', name: 'Jupiter' })
})

test('one button turns the globe back to the Observer', async () => {
  const user = userEvent.setup()
  render(<GlobeHome />)
  await user.click(screen.getByRole('button', { name: 'Go to your place' }))
  expect(useGlobeStore.getState().turn?.to).toEqual(lookFor(placeToGlobe(GREENWICH)))
})
