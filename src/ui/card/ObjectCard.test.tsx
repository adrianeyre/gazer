import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import RECORDED from '../../data/aircraft/adsbdb.fixture.json'
import type { SkyObject } from '../../scene/sky-object.ts'
import { useAimStore } from '../../store/aim-store.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useRouteStore } from '../../store/route-store.ts'
import { findSatellite, useSatelliteStore } from '../../store/satellite-store.ts'
import { ISS, showStations, whenIss } from '../../store/satellites.fixture.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { ObjectCard } from './ObjectCard.tsx'

const NOON = new Date('2026-12-29T12:00:00Z').getTime()
const NIGHT = new Date('2026-12-30T02:00:00Z').getTime()
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
const PLANE = { kind: 'aircraft', id: 'abc123', name: 'BAW123' } as const

const showPlane = (changes = {}) =>
  useAircraftStore.setState({
    tracks: updateTracks(new Map(), [makeAircraft({ latitude: 51.7, ...changes })], Date.now()),
  })

function open(object: SkyObject, time = NOON) {
  vi.setSystemTime(time)
  useClockStore.getState().returnToLive()
  render(<ObjectCard />)
  act(() => useSelectionStore.getState().select(object))
}

/** What the card says, as a list of its lines. */
function facts(): Record<string, string> {
  const card = screen.getByRole('region', { name: 'Details' })
  const values = within(card).queryAllByRole('definition')
  const terms = within(card).queryAllByRole('term')
  return Object.fromEntries(
    terms.map((term, index) => [term.textContent, values[index]?.textContent ?? '']),
  )
}

/** Stands in for adsbdb. It knows of no callsigns unless told otherwise. */
const fetch = vi.fn<typeof globalThis.fetch>()

const answerWith = (body: unknown, status = 200) =>
  fetch.mockImplementation(async () => new Response(JSON.stringify(body), { status }))

beforeEach(() => {
  fetch.mockReset()
  answerWith({ response: 'unknown callsign' }, 404)
  vi.stubGlobal('fetch', fetch)
  vi.useFakeTimers({ now: NOON, toFake: ['Date'] })
  useObserverStore.getState().choosePlace(GREENWICH)
})

afterEach(() => {
  act(() => useSelectionStore.getState().clear())
  useClockStore.getState().returnToLive()
  useObserverStore.getState().forgetPlace()
  useAircraftStore.setState(useAircraftStore.getInitialState())
  useRouteStore.setState(useRouteStore.getInitialState())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the card of an aircraft', () => {
  test('identifies it', () => {
    showPlane()
    open(PLANE)
    expect(screen.getByRole('heading', { name: 'BAW123' })).toBeVisible()
    expect(facts()).toEqual({
      Callsign: 'BAW123',
      Type: 'A320',
      Registration: 'G-TEST',
      Altitude: '10,700 m',
      Speed: '833 km/h',
      Heading: '90° (east)',
      Distance: '26.9 km',
      Bearing: '0° (north)',
    })
  })

  test('leaves out whatever is unknown', () => {
    showPlane({
      callsign: null,
      registration: null,
      typeCode: null,
      groundSpeedKnots: null,
      trackDegrees: null,
    })
    open({ ...PLANE, name: 'Plane' })
    expect(Object.keys(facts())).toEqual(['Altitude', 'Distance', 'Bearing'])
  })

  test('updates while it is open', () => {
    showPlane()
    open(PLANE)
    act(() => showPlane({ barometricAltitudeFeet: 12_000, callsign: 'BAW124' }))
    expect(facts()).toMatchObject({ Callsign: 'BAW124', Altitude: '3,660 m' })
  })

  test('says why when there is nothing to show', () => {
    showPlane()
    open(PLANE)
    act(() => useClockStore.getState().pause())
    expect(screen.getByText(/Planes are live only/)).toBeVisible()
    expect(facts()).toEqual({})

    act(() => {
      useClockStore.getState().returnToLive()
      useAircraftStore.setState({ tracks: new Map() })
    })
    expect(screen.getByText(/no longer hears from this plane/)).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Follow' })).not.toBeInTheDocument()
  })
})

const lines = () => {
  const { Airline, 'Usual route': route } = facts()
  return { Airline, route }
}

describe('the airline and usual route of an aircraft', () => {
  const nothing = { Airline: undefined, route: undefined }

  test('are looked up only once it is picked out, by callsign alone', async () => {
    answerWith(RECORDED.ACA959)
    showPlane({ callsign: 'ACA959' })
    render(<ObjectCard />)
    act(() => useSelectionStore.getState().select({ kind: 'body', name: 'Mars' }))
    expect(fetch).not.toHaveBeenCalled()

    act(() => useSelectionStore.getState().select(PLANE))
    expect(lines()).toEqual(nothing)
    await waitFor(() =>
      expect(lines()).toEqual({
        Airline: 'Air Canada',
        route: 'Montréal (YUL) to San José (SJO)',
      }),
    )
    expect(screen.getByText(/Airline and usual route from adsbdb/)).toBeVisible()
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      'https://api.adsbdb.com/v0/callsign/ACA959',
    ])
  })

  test('are remembered when the card is opened again', async () => {
    answerWith(RECORDED.ACA959)
    showPlane({ callsign: 'ACA959' })
    open(PLANE)
    await waitFor(() => expect(lines().Airline).toBe('Air Canada'))
    act(() => useSelectionStore.getState().clear())
    act(() => showPlane({ callsign: 'ACA959' }))
    act(() => useSelectionStore.getState().select(PLANE))
    expect(lines().Airline).toBe('Air Canada')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  test('name a stop on the way', async () => {
    answerWith(RECORDED.QFA31)
    showPlane({ callsign: 'QFA31' })
    open(PLANE)
    await waitFor(() =>
      expect(lines().route).toBe('Sydney (SYD) to London (LHR) via Singapore (SIN)'),
    )
  })

  test('change with the callsign', async () => {
    answerWith(RECORDED.ACA959)
    showPlane({ callsign: 'ACA959' })
    open(PLANE)
    await waitFor(() => expect(lines().Airline).toBe('Air Canada'))
    answerWith(RECORDED.QFA31)
    act(() => showPlane({ callsign: 'QFA31' }))
    expect(lines()).toEqual(nothing)
    await waitFor(() => expect(lines().Airline).toBe('Qantas'))
  })

  test.each([
    ['there is no match', () => answerWith({ response: 'unknown callsign' }, 404)],
    ['the lookup fails', () => answerWith({}, 500)],
    ['there is no connection', () => fetch.mockRejectedValue(new TypeError('Failed to fetch'))],
  ])('are left out when %s', async (_, prepare) => {
    prepare()
    showPlane()
    open(PLANE)
    expect(fetch).toHaveBeenCalledTimes(1)
    await act(async () => {})
    expect(lines()).toEqual(nothing)
    expect(facts()).toMatchObject({ Callsign: 'BAW123', Type: 'A320' })
    expect(screen.queryByText(/adsbdb/)).not.toBeInTheDocument()
  })

  test('are not looked up without a callsign', () => {
    showPlane({ callsign: null })
    open(PLANE)
    expect(fetch).not.toHaveBeenCalled()
  })
})

test('the card of a satellite shows its name, altitude and speed', async () => {
  const stop = await showStations(NOON)
  open(ISS, whenIss(true, GREENWICH, NOON))
  // The worker has answered by the next tick.
  act(() => useClockStore.setState({ time: new Date() }))
  expect(screen.getByRole('heading', { name: 'ISS' })).toBeVisible()
  expect(screen.getByText('Space station')).toBeVisible()
  expect(facts()).toEqual({
    Size: '109 m from end to end',
    Altitude: expect.stringMatching(/^4[12]\d km$/),
    Speed: expect.stringMatching(/^7\.7 km\/s \(27,[67]00 km\/h\)$/),
    Distance: expect.stringMatching(/ km$/),
    Direction: expect.stringMatching(/^\d\d° up in the /),
    'Catalogue number': '25544',
  })
  expect(screen.getByRole('button', { name: 'Follow' })).toBeVisible()

  act(() => useClockStore.getState().jump(new Date(NOON + 30 * 86_400_000)))
  expect(screen.getByText(/more than 7 days from its data/)).toBeVisible()
  stop()
})

const next = () => screen.getByRole('region', { name: 'Next Visible Pass' })
const NEW_YORK = { name: 'New York', latitude: 40.7128, longitude: -74.006, heightKm: 0 }

async function openIss() {
  const stop = await showStations(NOON)
  open(ISS)
  act(() => useClockStore.setState({ time: new Date() }))
  return stop
}

describe('the next Visible Pass on the card of a satellite', () => {
  test('says when, where to look and how high, and can go to it', async () => {
    useObserverStore.getState().choosePlace(NEW_YORK)
    const stop = await openIss()
    expect(next()).toHaveTextContent(
      'Should be visible tomorrow at 05:20, if the sky is clear (05:20 to 05:25 GMT-5).Highest at 05:20, 51° up in the north-east. Goes from north-east to south-east.',
    )
    expect(within(next()).getByRole('button', { name: /^Add to calendar/ })).toBeVisible()

    await userEvent.setup().click(within(next()).getByRole('button', { name: 'Show in the sky' }))
    expect(facts().Direction).toMatch(/^5[01]° up in the north-east$/)
    expect(screen.getByText('Overhead, and should be visible.')).toBeVisible()
    act(stop)
  })

  test('says so when there is none', async () => {
    // The Sun does not set there in December.
    useObserverStore
      .getState()
      .choosePlace({ name: 'Halley', latitude: -75.6, longitude: -26.2, heightKm: 0 })
    const stop = await openIss()
    expect(next()).toHaveTextContent('None in the next 7 days.')
    expect(within(next()).queryByRole('button')).not.toBeInTheDocument()
    act(stop)
  })
})

describe('the cards of the Sun, Moon and planets', () => {
  test('the Sun', () => {
    open({ kind: 'body', name: 'Sun' })
    expect(facts()).toMatchObject({
      Magnitude: '−26.8',
      Size: '1.4 million km across',
      Rises: expect.stringMatching(/^30 Dec at \d\d:\d\d$/),
      Sets: expect.stringMatching(/^\d\d:\d\d$/),
      Distance: '147.1 million km',
      Direction: '15° up in the south',
    })
  })

  test('the Moon has a phase', () => {
    open({ kind: 'body', name: 'Moon' }, NIGHT)
    expect(facts().Phase).toMatch(/^Waning gibbous, \d\d% lit$/)
    expect(facts()).toHaveProperty('Rises')
    expect(facts()).toHaveProperty('Sets')
    expect(facts().Distance).toMatch(/^\d{3},\d{3} km$/)
    expect(facts()).not.toHaveProperty('Magnitude')
  })

  test('a planet by day says that it cannot be seen', () => {
    open({ kind: 'body', name: 'Venus' })
    expect(screen.getByText('Planet')).toBeVisible()
    expect(facts()).toHaveProperty('Magnitude')
    expect(screen.getByText('Overhead, but can’t be seen: hidden by daylight.')).toBeVisible()
  })

  test('one that is not Overhead says when it rises', () => {
    open({ kind: 'body', name: 'Jupiter' })
    expect(screen.getByText(/^Not overhead at the moment. Next rise: \d\d:\d\d\.$/)).toBeVisible()
    expect(facts()).not.toHaveProperty('Direction')
  })
})

test('rise and set times are in the time zone of the place', () => {
  const tokyo = { name: 'Tokyo', latitude: 35.6762, longitude: 139.6503, heightKm: 0 }
  useObserverStore.getState().choosePlace(tokyo)
  open({ kind: 'body', name: 'Sun' })
  // Published times for Tokyo: the Sun rises at 06:50 and sets at 16:36.
  expect(facts()).toMatchObject({
    Rises: expect.stringMatching(/^30 Dec at 06:(49|50|51)$/),
    Sets: expect.stringMatching(/^30 Dec at 16:3[5-7]$/),
  })
})

test('the card of a star, and of one that never rises', async () => {
  open({ kind: 'star', star: 0 }, NIGHT)
  expect(screen.getByRole('heading', { name: 'Sirius' })).toBeVisible()
  expect(facts()).toMatchObject({ Magnitude: '−1.4', Constellation: 'Canis Major' })
  expect(screen.getByText('Overhead, and should be visible.')).toBeVisible()

  // Canopus.
  act(() => useSelectionStore.getState().select({ kind: 'star', star: 1 }))
  expect(screen.getByText('Not overhead at the moment. It never rises here.')).toBeVisible()
  expect(facts()).toHaveProperty('Constellation', 'Carina')
  // What there is to learn about it loads a moment later.
  await waitFor(() => expect(facts()).toHaveProperty('Also called', 'Alpha Carinae'))
  expect(facts()).not.toHaveProperty('Rises')
})

test('the card of a constellation', () => {
  open({ kind: 'constellation', id: 'Ori' }, NIGHT)
  expect(screen.getByRole('heading', { name: 'Orion' })).toBeVisible()
  expect(facts()).toMatchObject({ 'Brightest named star': 'Rigel' })
})

test('without a place, it asks for one', () => {
  useObserverStore.getState().forgetPlace()
  open({ kind: 'body', name: 'Mars' })
  expect(screen.getByText(/Choose a place/)).toBeVisible()
})

const isOpen = () => useSelectionStore.getState().selected !== null

const swipe = (distance: number) => {
  const title = screen.getByRole('heading', { name: 'Mars' })
  fireEvent.pointerDown(title, { pointerId: 1, clientY: 500 })
  fireEvent.pointerMove(title, { pointerId: 1, clientY: 500 + distance })
  fireEvent.pointerUp(title, { pointerId: 1, clientY: 500 + distance })
}

describe('closing the card', () => {
  const mars = { kind: 'body', name: 'Mars' } as const

  test('by its button, with the focus going back to where it was', async () => {
    const user = userEvent.setup()
    render(<button type="button">Before</button>)
    screen.getByRole('button', { name: 'Before' }).focus()
    open(mars)
    expect(screen.getByRole('region', { name: 'Mars' })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(isOpen()).toBe(false)
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus()
  })

  test('by Escape, unless something else used the key', () => {
    open(mars)
    const used = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    used.preventDefault()
    act(() => void document.body.dispatchEvent(used))
    expect(isOpen()).toBe(true)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(isOpen()).toBe(false)
  })

  test('by a long swipe down, but not a short one', () => {
    HTMLElement.prototype.setPointerCapture = () => {}
    // Only a phone has a card to swipe. Anywhere else, this moves it.
    const matchMedia = window.matchMedia.bind(window)
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      matchMedia(query.includes('40rem') ? 'not all' : query),
    )
    open(mars)
    swipe(30)
    expect(isOpen()).toBe(true)
    swipe(120)
    expect(isOpen()).toBe(false)
  })
})

test('the Follow button starts and stops following', async () => {
  const user = userEvent.setup()
  showPlane()
  open(PLANE)
  await user.click(screen.getByRole('button', { name: 'Follow' }))
  expect(useAimStore.getState().aim?.kind).toBe('follow')
  await user.click(screen.getByRole('button', { name: 'Following', pressed: true }))
  expect(useAimStore.getState().aim).toBeNull()
})

test('an open card does not make satellites blink while time runs fast', async () => {
  const stop = await showStations(NOON)
  open(ISS)
  const { place } = useObserverStore.getState()
  const look = () =>
    act(() => {
      if (place) findSatellite(ISS.catalogueNumber, place, currentTime())
    })
  act(() => useClockStore.getState().run(3600))
  // The clock's own time, which changes each second, is now 6 minutes behind.
  vi.setSystemTime(NOON + 100)
  look()
  // If the card had asked about then, the answers for now would be gone and asked for again.
  const { answers } = useSatelliteStore.getState()
  look()
  expect(useSatelliteStore.getState().answers).toBe(answers)
  act(stop)
})
