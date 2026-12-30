import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { findSatellite } from '../../store/satellite-store.ts'
import { ISS, showStations, whenIss } from '../../store/satellites.fixture.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { ObjectCard } from '../card/ObjectCard.tsx'
import { updateList, type Listed } from './list-overhead.ts'
import { SkyListDialog, UPDATE_EVERY_MS } from './SkyListDialog.tsx'

const EVENING = new Date('2026-12-29T18:00:00Z').getTime()
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }

const showPlanes = (...callsigns: string[]) =>
  useAircraftStore.setState({
    answeredAt: Date.now(),
    answeredRange: 'sky',
    tracks: updateTracks(
      new Map(),
      callsigns.map((callsign, index) =>
        makeAircraft({ id: callsign, callsign, latitude: 51.6 + index / 50, groundSpeedKnots: 0 }),
      ),
      Date.now(),
    ),
  })

const initialLayers = useLayerStore.getState()

beforeEach(() => {
  vi.useFakeTimers({ now: EVENING, toFake: ['Date', 'setInterval', 'clearInterval'] })
  useClockStore.getState().returnToLive()
  useObserverStore.getState().choosePlace(GREENWICH)
})
afterEach(() => {
  act(() => {
    useSelectionStore.getState().clear()
    useLayerStore.setState(initialLayers)
    useObserverStore.getState().forgetPlace()
    useAircraftStore.setState(useAircraftStore.getInitialState())
  })
  useClockStore.getState().returnToLive()
  vi.useRealTimers()
})

const open = () =>
  render(
    <>
      <ObjectCard />
      <SkyListDialog onClose={() => {}} />
    </>,
  )
const group = (name: RegExp) => screen.getByRole('region', { name })
const names = (name: RegExp) =>
  within(group(name))
    .getAllByRole('button')
    .map((button) => button.querySelector('span > span')?.textContent)
const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

test('lists what is Overhead by type, with where it is and whether it is Visible', () => {
  showPlanes('BAW123')
  open()
  // It is after sunset, with Saturn high in the south.
  const bodies = group(/^Sun, Moon and planets/)
  expect(within(bodies).queryByRole('button', { name: /^Sun/ })).toBeNull()
  expect(within(bodies).getByRole('button', { name: /^Saturn/ })).toHaveAccessibleName(
    /^Saturn \d+° up in the [a-z-]+\. Should be visible$/,
  )
  // Too faint to see, however dark it is.
  expect(within(bodies).getByRole('button', { name: /^Neptune/ })).toHaveAccessibleName(
    /Too faint to see$/,
  )
  expect(within(group(/^Planes/)).getByRole('button')).toHaveAccessibleName(
    /^BAW123 \d+° up in the north\. 17\.\d km away$/,
  )
  expect(names(/^Constellations/).length).toBeGreaterThan(10)
  expect(names(/^Named stars/)).toContain('Capella')
})

test('satellites are there too', async () => {
  const from = Date.parse('2026-12-29T00:00:00Z')
  const time = whenIss(true, GREENWICH, from)
  vi.setSystemTime(time)
  useClockStore.getState().returnToLive()
  const stop = await showStations(from)
  // The first look asks the worker.
  findSatellite(ISS.catalogueNumber, GREENWICH, currentTime())
  open()
  expect(within(group(/^Satellites/)).getByRole('button', { name: /^ISS/ })).toHaveAccessibleName(
    /^ISS \d+° up in the /,
  )
  act(stop)
})

test('choosing one opens its card', async () => {
  open()
  await userEvent.click(screen.getByRole('button', { name: /^Saturn/ }))
  expect(screen.getByRole('region', { name: 'Saturn' })).toHaveTextContent('Planet')
})

test('leaves out what the filters hide', () => {
  showPlanes('BAW123')
  useLayerStore.setState({ aircraft: false, planets: false, stars: false, constellations: false })
  open()
  expect(screen.queryByRole('button', { name: /^Saturn/ })).toBeNull()
  for (const name of [/^Planes/, /^Named stars/, /^Constellations/]) {
    expect(screen.queryByRole('region', { name })).toBeNull()
  }
  expect(group(/^Satellites/)).toBeVisible()
})

test('brings itself up to date without moving the focus or anything on screen', () => {
  showPlanes('AAA1', 'BBB2', 'CCC3')
  open()
  const second = screen.getByRole('button', { name: /^BBB2/ })
  second.focus()

  // The first has gone, and a nearer one has come.
  act(() => showPlanes('NEW4', 'BBB2', 'CCC3'))
  pass(UPDATE_EVERY_MS)
  expect(names(/^Planes/)).toEqual(['AAA1', 'BBB2', 'CCC3', 'NEW4'])
  expect(screen.getByRole('button', { name: /^AAA1/ })).toHaveAccessibleName(/No longer overhead$/)
  expect(screen.getByRole('heading', { name: 'Planes (3)' })).toBeVisible()
  expect(second).toHaveFocus()
})

test('planes that were lost with the source are not said to have set', () => {
  showPlanes('AAA1')
  open()
  act(() =>
    useAircraftStore.setState({
      tracks: new Map(),
      problem: { retryAt: EVENING + 60_000, isQuotaUsedUp: true },
    }),
  )
  pass(UPDATE_EVERY_MS)
  expect(screen.getByRole('button', { name: /^AAA1/ })).toHaveAccessibleName(/lost track of it$/)
  expect(group(/^Planes/)).toHaveTextContent(/No more planes until/)
})

test('the first planes show as soon as they come', () => {
  open()
  expect(within(group(/^Planes/)).queryByRole('button')).toBeNull()
  act(() => showPlanes('AAA1'))
  expect(names(/^Planes/)).toEqual(['AAA1'])
})

test('does not read out every update', () => {
  showPlanes('AAA1')
  open()
  for (const button of screen.getAllByRole('button')) {
    expect(button.closest('[aria-live], output, [role="status"], [role="alert"]')).toBeNull()
  }
})

test('more of a long group show when asked for, and reading goes on from there', async () => {
  showPlanes(...Array.from({ length: 25 }, (_, index) => `P${100 + index}`))
  open()
  const planes = group(/^Planes/)
  expect(within(planes).getAllByRole('listitem')).toHaveLength(20)
  await userEvent.click(within(planes).getByRole('button', { name: 'Show more: planes' }))
  expect(within(planes).getAllByRole('listitem')).toHaveLength(25)
  expect(within(planes).getByRole('button', { name: /^P120/ })).toHaveFocus()
})

test('says why there are no planes, when it is not that the sky is empty', () => {
  useAircraftStore.setState({ problem: { retryAt: EVENING + 60_000, isQuotaUsedUp: false } })
  open()
  expect(group(/^Planes/)).toHaveTextContent('Planes unavailable')
})

test('a Scrubbed clock lists the sky at that time, without planes', () => {
  showPlanes('BAW123')
  useClockStore.getState().jump(new Date('2026-06-21T12:00:00Z'))
  useClockStore.getState().pause()
  open()
  expect(screen.getByText(/on Sun 21 Jun 2026 at 13:00, from Greenwich/)).toBeVisible()
  expect(screen.getByRole('button', { name: /^Sun/ })).toHaveAccessibleName(/Should be visible$/)
  expect(group(/^Planes/)).toHaveTextContent('Planes are live only')
})

test('without a place, it asks for one', () => {
  useObserverStore.getState().forgetPlace()
  open()
  expect(screen.getByText(/^Choose a place first/)).toBeVisible()
})

const planet = (name: 'Mars' | 'Venus' | 'Jupiter' | 'Saturn'): Listed => ({
  object: { kind: 'body', name },
  name,
  direction: { azimuth: 0, elevation: 10 },
  visibility: { isVisible: true },
})

describe('updating', () => {
  const [mars, venus, jupiter, saturn] = [
    planet('Mars'),
    planet('Venus'),
    planet('Jupiter'),
    planet('Saturn'),
  ]

  test('only what nobody has seen yet may change places', () => {
    const { solarSystem = [] } = updateList(
      { solarSystem: [mars, venus, jupiter] },
      { solarSystem: [saturn, jupiter, venus] },
      { solarSystem: 2 },
    )
    expect(solarSystem.map(({ name, isGone }) => [name, isGone])).toEqual([
      ['Mars', true],
      ['Venus', undefined],
      ['Saturn', undefined],
      ['Jupiter', undefined],
    ])
  })

  test('what comes back is no longer gone', () => {
    const { solarSystem } = updateList(
      { solarSystem: [{ ...mars, isGone: true }] },
      { solarSystem: [mars] },
      { solarSystem: 20 },
    )
    expect(solarSystem).toEqual([mars])
  })
})
