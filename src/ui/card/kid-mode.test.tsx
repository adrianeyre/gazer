import { act, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import RECORDED from '../../data/aircraft/adsbdb.fixture.json'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useRouteStore } from '../../store/route-store.ts'
import { ISS, showStations, whenIss } from '../../store/satellites.fixture.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { FACTS } from '../../text/facts.ts'
import { ObjectCard } from './ObjectCard.tsx'

const NIGHT = Date.parse('2026-12-30T02:00:00Z')
const NOON = Date.parse('2026-12-29T12:00:00Z')
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }

beforeEach(() => {
  vi.useFakeTimers({ now: NIGHT, toFake: ['Date'] })
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(RECORDED.ACA959)))
  useObserverStore.setState({ place: GREENWICH })
  useSettingsStore.getState().change({ kidMode: true })
})
afterEach(() => {
  act(() => {
    useSelectionStore.getState().clear()
    useSettingsStore.getState().reset()
    useViewStore.getState().choose('sky')
    useClockStore.getState().returnToLive()
  })
  useObserverStore.setState({ place: null })
  useAircraftStore.setState(useAircraftStore.getInitialState())
  useRouteStore.setState(useRouteStore.getInitialState())
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function open(object: SkyObject, time = NIGHT) {
  vi.setSystemTime(time)
  useClockStore.getState().returnToLive()
  render(<ObjectCard />)
  act(() => useSelectionStore.getState().select(object))
}

function details(): Record<string, string> {
  const values = screen.queryAllByRole('definition')
  const terms = screen.queryAllByRole('term')
  return Object.fromEntries(
    terms.map((term, index) => [term.textContent, values[index]?.textContent ?? '']),
  )
}

const facts = () =>
  within(screen.getByRole('region', { name: 'Did you know?' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

describe('each card in Kid mode has fewer details, in simpler words', () => {
  test('a plane', async () => {
    useAircraftStore.setState({
      tracks: updateTracks(
        new Map(),
        [makeAircraft({ latitude: 51.7, callsign: 'ACA959' })],
        NIGHT,
      ),
    })
    open({ kind: 'aircraft', id: 'abc123', name: 'ACA959' })
    expect(await screen.findByText('Air Canada')).toBeVisible()
    expect(details()).toEqual({
      Airline: 'Air Canada',
      'Usually flies': 'Montréal to San José',
      'Kind of plane': 'A320',
      'How high': '10,700 m',
      'How fast': '833 km/h',
      'How far away': expect.stringMatching(/ km$/),
      'Where to look': expect.stringMatching(/ up in the north$| in the north$/),
    })
  })

  test('the ISS, with a fact', async () => {
    const stop = await showStations(NOON)
    open(ISS, whenIss(true, GREENWICH, NOON))
    act(() => useClockStore.setState({ time: new Date() }))
    expect(Object.keys(details())).toEqual(
      expect.arrayContaining(['How wide', 'How high', 'How fast', 'Where to look']),
    )
    expect(details()).not.toHaveProperty('Catalogue number')
    expect(facts()).toHaveLength(1)
    expect(screen.getByRole('region', { name: 'When to look for it' })).toBeVisible()
    act(stop)
  })

  test('the Moon, with a fact', () => {
    open({ kind: 'body', name: 'Moon' })
    expect(Object.keys(details()).toSorted()).toEqual(
      [
        'Comes up',
        'Goes down',
        'How far away',
        'How wide',
        'Its shape',
        'Where to look',
      ].toSorted(),
    )
    // Without a number for how much of it is lit.
    expect(details()['Its shape']).toBe('Waning gibbous')
    expect(FACTS.Moon.map(({ kid }) => kid)).toContain(facts()[0])
    expect(screen.getByText('Look up! You should be able to see it.')).toBeVisible()
  })

  test('a planet that cannot be seen by day', () => {
    open({ kind: 'body', name: 'Venus' }, NOON)
    expect(
      screen.getByText(/^It’s up there now, but you can’t see it\. The sky is too/),
    ).toBeVisible()
    expect(details()).not.toHaveProperty('Magnitude')
    expect(facts()).toHaveLength(1)
  })

  test('a star and a constellation, which have no facts', () => {
    open({ kind: 'star', star: 0 })
    expect(details()).toMatchObject({ 'Star pattern': 'Canis Major' })
    expect(details()).not.toHaveProperty('Magnitude')
    expect(screen.queryByText('Did you know?')).toBeNull()
    act(() => useSelectionStore.getState().select({ kind: 'constellation', id: 'Ori' }))
    expect(details()).toMatchObject({ 'Brightest star': 'Rigel' })
  })

  test('the Earth', () => {
    open({ kind: 'earth' })
    expect(Object.keys(details())).toEqual(['How wide'])
  })
})

test('a closer look has all three facts, in simpler words', () => {
  open({ kind: 'body', name: 'Moon' })
  act(() => useViewStore.getState().openDetail())
  expect(facts()).toEqual(FACTS.Moon.map(({ kid }) => kid))
})

const names = () => screen.getAllByRole('button').map((button) => button.textContent)

test('nothing that can be pressed is lost', () => {
  open({ kind: 'body', name: 'Moon' })
  const inKidMode = names()
  act(() => useSettingsStore.getState().change({ kidMode: false }))
  expect(names()).toEqual(inKidMode)
})
