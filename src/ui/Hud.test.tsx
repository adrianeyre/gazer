import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test } from 'vitest'
import { updateTracks } from '../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../data/aircraft/aircraft.fixture.ts'
import { useAircraftStore } from '../store/aircraft-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { showStations } from '../store/satellites.fixture.ts'
import { recallLayers, useLayerStore } from '../store/layer-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { useSatelliteStore } from '../store/satellite-store.ts'
import { useViewStore } from '../store/view-store.ts'
import { Heading } from './Heading.tsx'
import { MenuControl } from './menu/MenuControl.tsx'

beforeEach(() => {
  useLookStore.setState({ direction: { azimuth: 0, elevation: 0 } })
  useLayerStore.setState(useLayerStore.getInitialState())
})

test('the heading follows the view as it turns', () => {
  render(<Heading />)
  expect(screen.getByText('N 0°')).toBeVisible()

  act(() => useLookStore.getState().turnBy(92.4, 0))
  expect(screen.getByText('E 92°')).toBeVisible()
  expect(screen.getByText('Facing east, 92 degrees')).toBeInTheDocument()

  act(() => useLookStore.getState().turnBy(-92.7, 0))
  expect(screen.getByText('N 0°')).toBeVisible()
})

const FILTERS = [
  ['Planes', 'aircraft', true],
  ['Satellites', 'satellites', true],
  ['Planets', 'planets', true],
  ['Stars', 'stars', true],
  ['Constellations', 'constellations', true],
  ['Labels', 'labels', true],
  ['Grid', 'grid', false],
  ['Constellation lines', 'constellationLines', true],
  ['Constellation names', 'constellationNames', true],
  ['Star names', 'starNames', true],
  ['Space stations', 'spaceStations', true],
  ['Starlink', 'starlink', true],
  ['Navigation', 'navigation', true],
  ['Weather', 'weather', true],
  ['Other satellites', 'otherSatellites', true],
] as const

test('parts of the sky can be switched on and off with the keyboard', async () => {
  const user = userEvent.setup()
  render(<MenuControl />)
  await user.tab()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('dialog', { name: 'Menu' })).toBeVisible()
  expect(screen.getByRole('group', { name: 'Show in the sky' })).toBeVisible()
  screen.getByRole('checkbox', { name: FILTERS[0][0] }).focus()

  for (const [name, layer, isOnAtFirst] of FILTERS) {
    const box = screen.getByRole<HTMLInputElement>('checkbox', { name })
    expect(box.checked).toBe(isOnAtFirst)
    expect(box).toHaveFocus()
    await user.keyboard(' ')
    expect(useLayerStore.getState()[layer]).toBe(!isOnAtFirst)
    expect(recallLayers()[layer]).toBe(!isOnAtFirst)
    await user.keyboard(' ')
    expect(useLayerStore.getState()[layer]).toBe(isOnAtFirst)
    await user.tab()
  }

  await user.click(screen.getByRole('button', { name: 'Close dialog' }))
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
})

test('a detail cannot be switched while what it belongs to is off', async () => {
  const user = userEvent.setup()
  render(<MenuControl />)
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  await user.click(screen.getByRole('checkbox', { name: 'Constellations' }))
  expect(screen.getByRole('checkbox', { name: 'Constellation lines' })).toBeDisabled()
  expect(screen.getByRole('checkbox', { name: 'Star names' })).toBeEnabled()
  await user.click(screen.getByRole('checkbox', { name: 'Labels' }))
  expect(screen.getByRole('checkbox', { name: 'Star names' })).toBeDisabled()
})

test('the numbers of planes and satellites Overhead are beside them, even when they are off', async () => {
  const user = userEvent.setup()
  const now = Date.now()
  const place = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
  useObserverStore.getState().choosePlace(place)
  const stop = await showStations(now)
  const planes = [makeAircraft({ id: 'abc121' }), makeAircraft({ id: 'abc122' })]
  useAircraftStore.setState({ tracks: updateTracks(new Map(), planes, now) })
  render(<MenuControl />)
  await user.click(screen.getByRole('button', { name: 'Menu' }))

  await user.click(screen.getByRole('checkbox', { name: /^Planes, ?2 overhead$/ }))
  expect(screen.getByRole('checkbox', { name: /^Planes, ?2 overhead$/ })).not.toBeChecked()
  expect(screen.getByRole('checkbox', { name: /^Satellites, ?\d+ overhead$/ })).toBeVisible()

  act(() => useClockStore.getState().pause())
  expect(screen.getByRole('checkbox', { name: /^Planes, ?Live only$/ })).toBeVisible()
  act(() => {
    stop()
    useClockStore.getState().returnToLive()
    useObserverStore.getState().forgetPlace()
    useAircraftStore.setState(useAircraftStore.getInitialState())
  })
})

const openMenu = async () => {
  const user = userEvent.setup()
  render(<MenuControl />)
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  return user
}

const catalogueBox = () => screen.getByRole('checkbox', { name: /^Full catalogue/ })

describe('satellite groups', () => {
  test('each has its own count, and together they make up the total', async () => {
    useObserverStore
      .getState()
      .choosePlace({ name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 })
    useViewStore.getState().choose('globe')
    const stop = await showStations(Date.now())
    await openMenu()
    act(() => useClockStore.setState({ time: new Date() }))
    expect(screen.getByRole('checkbox', { name: /^Satellites, ?3 in orbit$/ })).toBeVisible()
    expect(screen.getByRole('checkbox', { name: /^Space stations, ?2 in orbit$/ })).toBeVisible()
    expect(screen.getByRole('checkbox', { name: /^Other satellites, ?1 in orbit$/ })).toBeVisible()
    expect(screen.getByRole('checkbox', { name: /^Starlink, ?0 in orbit$/ })).toBeVisible()
    act(() => {
      stop()
      useViewStore.getState().choose('sky')
      useObserverStore.getState().forgetPlace()
    })
  })

  test('cannot be switched while all satellites are off', async () => {
    const user = await openMenu()
    await user.click(screen.getByRole('checkbox', { name: 'Satellites' }))
    expect(screen.getByRole('checkbox', { name: 'Starlink' })).toBeDisabled()
  })

  test('the full catalogue is off at first, and shows its size before it is switched on', async () => {
    const user = await openMenu()
    expect(catalogueBox()).not.toBeChecked()
    expect(catalogueBox()).toHaveAccessibleName(/2\.6 MB download$/)

    await user.click(catalogueBox())
    expect(useSatelliteStore.getState().wantsCatalogue).toBe(true)
    expect(catalogueBox()).toHaveAccessibleName(/Downloading…$/)
    act(() => useSatelliteStore.setState({ catalogueRetryAt: Date.now() }))
    expect(catalogueBox()).toHaveAccessibleName(/Not available$/)
    act(() =>
      useSatelliteStore.setState({ catalogueRetryAt: null, fetchedAt: { active: Date.now() } }),
    )
    expect(catalogueBox()).toHaveAccessibleName(/0 loaded$/)
    await user.click(catalogueBox())
    expect(useSatelliteStore.getState().wantsCatalogue).toBe(false)
    act(() => useSatelliteStore.setState(useSatelliteStore.getInitialState()))
  })
})

test('the red theme can be switched on and off', async () => {
  const user = userEvent.setup()
  render(<MenuControl />)
  await user.click(screen.getByRole('button', { name: 'Menu' }))
  await user.click(screen.getByRole('checkbox', { name: 'Red night theme' }))
  expect(document.documentElement.dataset.theme).toBe('red')
  await user.click(screen.getByRole('checkbox', { name: 'Red night theme' }))
  expect(document.documentElement.dataset.theme).toBe('midnight')
})
