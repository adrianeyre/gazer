import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import { readCities } from '../../data/cities/cities.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { useAimStore } from '../../store/aim-store.ts'
import { startAircraft, useAircraftStore } from '../../store/aircraft-store.ts'
import { useCityStore } from '../../store/city-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useDetailStore } from '../../store/detail-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { ISS, showStations, whenIss } from '../../store/satellites.fixture.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useShareStore } from '../../store/share-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { followSharedLinks } from './open-shared.ts'
import { ShareDialog } from './ShareDialog.tsx'
import { writeShared, type SharedView } from './share-link.ts'
import { ShareMessage } from './ShareMessage.tsx'

const NOW = Date.parse('2026-12-30T02:00:00Z')
const NOON = new Date('2026-12-29T12:00:00Z')
const GREENWICH = { name: 'Secret Village', latitude: 51.4779, longitude: 0.0123, heightKm: 0 }
const MOON: SkyObject = { kind: 'body', name: 'Moon' }
const PLANE: SkyObject = { kind: 'aircraft', id: 'abc123', name: 'BAW123' }

let stop = () => {}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  useObserverStore.setState({ place: GREENWICH })
})
afterEach(() => {
  stop()
  stop = () => {}
  act(() => {
    useSelectionStore.getState().clear()
    useClockStore.getState().returnToLive()
    useViewStore.getState().choose('sky')
    useShareStore.getState().say(null)
    useAircraftStore.setState(useAircraftStore.getInitialState())
    useSatelliteStore.setState(useSatelliteStore.getInitialState())
    useDetailStore.setState(useDetailStore.getInitialState())
    useAimStore.getState().stop()
  })
  useObserverStore.setState({ place: null })
  window.history.replaceState(null, '', '/')
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function follow(shared: Partial<SharedView>) {
  followHash(writeShared({ view: 'sky', time: null, object: null, ...shared }))
}
function followHash(hash: string) {
  window.history.replaceState(null, '', `/#${hash}`)
  stop = followSharedLinks()
}
const message = () => useShareStore.getState().message
const picked = () => useLandmarkStore.getState().picked
const selected = () => useSelectionStore.getState().selected

describe('following a link', () => {
  test('opens its view, its time and its object', () => {
    follow({ view: 'globe', time: NOON, object: MOON })
    expect(useViewStore.getState().view).toBe('globe')
    expect(useClockStore.getState().clock.mode).not.toBe('live')
    expect(useClockStore.getState().time).toEqual(NOON)
    expect(selected()).toEqual(MOON)
  })

  test('to Live opens Live', () => {
    useClockStore.getState().jump(NOON)
    follow({ object: MOON })
    expect(useClockStore.getState().clock.mode).toBe('live')
    expect(message()).toBeNull()
    // It is Overhead here, so the view turns to it.
    expect(useAimStore.getState().aim).not.toBeNull()
  })

  test('to a closer look flies there', () => {
    follow({ view: 'detail', object: { kind: 'body', name: 'Saturn' } })
    expect(useViewStore.getState()).toMatchObject({ view: 'detail', mainView: 'sky' })
    expect(useDetailStore.getState().object).toEqual({ kind: 'body', name: 'Saturn' })
  })

  test('says so when the object is not Overhead for whoever opens it', () => {
    follow({ time: NOON, object: { kind: 'body', name: 'Jupiter' } })
    expect(selected()).toEqual({ kind: 'body', name: 'Jupiter' })
    expect(message()).toMatch(/^Jupiter isn’t overhead where you are/)
  })

  test('switches on whatever its object needs', () => {
    act(() => useLayerStore.getState().toggle('planets'))
    follow({ object: { kind: 'body', name: 'Jupiter' } })
    expect(useLayerStore.getState().planets).toBe(true)
  })

  test('works again for the next link in the same tab', () => {
    follow({ object: MOON })
    window.history.replaceState(
      null,
      '',
      `/#${writeShared({ view: 'solar', time: null, object: null })}`,
    )
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(useViewStore.getState().view).toBe('solar')
    expect(selected()).toBeNull()
    // A reload starts as usual.
    expect(window.location.hash).toBe('')
  })

  test('without a place says to choose one, and then goes on', () => {
    useObserverStore.setState({ place: null })
    follow({ object: MOON })
    expect(message()).toBe('Choose a place to see where the Moon is in your sky.')
    useObserverStore.setState({ place: GREENWICH })
    expect(message()).toBeNull()
    expect(useAimStore.getState().aim).not.toBeNull()
  })
})

test('a damaged link opens the usual view, and says so', () => {
  followHash('v=1&view=sky&time=soon')
  expect(useViewStore.getState().view).toBe('sky')
  expect(useClockStore.getState().clock.mode).toBe('live')
  expect(message()).toMatch(/^This link is damaged or too old/)
})

test('a link that is nothing to do with sharing is left alone', () => {
  followHash('top')
  expect(message()).toBeNull()
  expect(window.location.hash).toBe('#top')
})

const showPlane = () =>
  useAircraftStore.setState({
    tracks: updateTracks(new Map(), [makeAircraft({ latitude: 51.7 })], NOW),
    answeredAt: NOW,
  })

describe('a link to a plane', () => {
  test('waits for the first answer, and then opens its card', () => {
    follow({ object: PLANE })
    expect(selected()).toBeNull()
    expect(message()).toBeNull()
    showPlane()
    expect(selected()).toEqual(PLANE)
    expect(message()).toBeNull()
  })

  test('says so if it is no longer there', () => {
    follow({ object: PLANE })
    useAircraftStore.setState({ tracks: new Map(), answeredAt: NOW })
    expect(selected()).toBeNull()
    expect(message()).toBe(
      'The plane in this link is no longer in range, so the link can’t show it.',
    )
  })

  test('says so at once for a time in the past', () => {
    showPlane()
    follow({ object: PLANE, time: NOON })
    expect(message()).toMatch(/no longer in range/)
  })

  test('gives up once someone picks something else', () => {
    follow({ object: PLANE })
    useSelectionStore.getState().select(MOON)
    showPlane()
    expect(selected()).toEqual(MOON)
  })
})

describe('a link to a satellite', () => {
  test('waits for the orbits, and turns to it', async () => {
    const time = new Date(whenIss(true, GREENWICH, NOW))
    follow({ object: ISS, time })
    expect(selected()).toEqual(ISS)
    const stopStations = await showStations(NOW)
    act(() => useClockStore.setState({ time }))
    expect(message()).toBeNull()
    expect(useAimStore.getState().aim).not.toBeNull()
    stopStations()
  })

  test('says so if nobody knows of it any more', async () => {
    follow({ object: { kind: 'satellite', catalogueNumber: 1 } })
    const stopStations = await showStations(NOW)
    expect(message()).toMatch(/^Gazer has no data for the satellite/)
    expect(selected()).toBeNull()
    stopStations()
  })

  test('says so if the time is too far from its data', async () => {
    const stopStations = await showStations(NOW)
    follow({ object: ISS, time: new Date(NOW + 30 * 86_400_000) })
    expect(message()).toMatch(/too far from the satellite’s data/)
    stopStations()
  })
})

const link = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Link' }).value

describe('sharing', () => {
  test('makes a link to what is on the screen, without the place in any form', () => {
    useClockStore.getState().jump(NOON)
    useSelectionStore.getState().select(MOON)
    useAimStore.getState().turnTo({ azimuth: 123, elevation: 45 })
    render(<ShareDialog onClose={() => {}} />)
    const { hash } = new URL(link())
    // Which way the view points is left out too: with a time and an object, it gives the place away.
    expect(hash).toBe(`#v=1&view=sky&time=${NOON.getTime() / 1000}&object=body:Moon`)
    expect(decodeURIComponent(link())).not.toMatch(/Secret|51\.|0\.0123|123|look|azimuth/)
    expect(screen.getByText(/The link doesn’t say where you are/)).toBeVisible()
    expect(screen.queryByText(/does name a plane/)).toBeNull()
  })

  test('warns that a plane is one that is near', () => {
    useSelectionStore.getState().select(PLANE)
    render(<ShareDialog onClose={() => {}} />)
    expect(screen.getByText(/It does name a plane that is near you now/)).toBeVisible()
  })

  test('copies the link', async () => {
    const user = userEvent.setup()
    render(<ShareDialog onClose={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(await navigator.clipboard.readText()).toBe(link())
    expect(screen.getByText('Copied.')).toBeVisible()
  })

  test('says so when it cannot be copied', async () => {
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('no'))
    render(<ShareDialog onClose={() => {}} />)
    await user.click(screen.getByRole('button', { name: 'Copy link' }))
    expect(screen.getByText(/couldn’t be copied/)).toBeVisible()
    expect(screen.getByRole('textbox', { name: 'Link' })).toHaveFocus()
  })
})

test('the message goes once it is closed', async () => {
  useShareStore.getState().say('Something about a link')
  render(<ShareMessage />)
  expect(screen.getByRole('status')).toHaveTextContent('Something about a link')
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
})

describe('a link to a close look at a plane', () => {
  test('waits until the plane is heard from', () => {
    follow({ view: 'detail', object: PLANE })
    expect(useViewStore.getState().view).toBe('sky')
    act(() =>
      useAircraftStore.setState({
        answeredAt: NOW,
        tracks: updateTracks(new Map(), [makeAircraft()], NOW),
      }),
    )
    expect(useViewStore.getState().view).toBe('detail')
    expect(useDetailStore.getState().object).toMatchObject({ kind: 'aircraft', id: 'abc123' })
    expect(message()).toBeNull()
  })

  test('says so when it has gone', () => {
    follow({ view: 'detail', object: PLANE })
    act(() => useAircraftStore.setState({ answeredAt: NOW, tracks: new Map() }))
    expect(useViewStore.getState().view).toBe('sky')
    expect(message()).toMatch(/no longer in range/)
  })
})

describe('a link to a Landmark', () => {
  const LONDON = 'London\t\tEngland\tGB\t51.51\t-0.13\t25\t1knxb\t8961989\tEurope/London\tC\n'
  const london = `city:${parseInt('1knxb', 36)}`
  const answer = vi.fn<typeof fetch>()

  beforeEach(() => vi.stubGlobal('fetch', answer))
  afterEach(() => {
    act(() => useLandmarkStore.getState().clear())
    useCityStore.setState(useCityStore.getInitialState())
    vi.unstubAllGlobals()
  })
  const showList = () => {
    const list = readCities(LONDON)
    act(() =>
      useCityStore.setState({ list, byId: new Map(list.map(({ city }) => [city.id, city])) }),
    )
  }

  test.each(['europe', 'FR', 'GL'])('opens the globe with the card of %s', (landmark) => {
    useObserverStore.setState({ place: null })
    follow({ view: 'globe', time: NOON, landmark })
    expect(useViewStore.getState().view).toBe('globe')
    expect(useClockStore.getState().time).toEqual(NOON)
    expect(picked()).toBe(landmark)
    expect(message()).toBeNull()
  })

  test('to a City waits for the list', () => {
    answer.mockReturnValue(new Promise(() => {}))
    useLayerStore.getState().toggle('cities')
    follow({ view: 'globe', landmark: london })
    expect(message()).toBe('Finding the city in this link…')
    showList()
    expect(picked()).toBe(london)
    expect(useLayerStore.getState().cities).toBe(true)
    expect(message()).toBeNull()
  })

  test('to a City that has gone opens the usual view, and says so', () => {
    showList()
    follow({ view: 'globe', time: NOON, landmark: 'city:123456789' })
    expect(useViewStore.getState().view).toBe('sky')
    expect(useClockStore.getState().clock.mode).toBe('live')
    expect(picked()).toBeNull()
    expect(message()).toMatch(/no longer in Gazer’s list/)
  })

  test('to a City says so when the list cannot be downloaded', () => {
    answer.mockReturnValue(new Promise(() => {}))
    follow({ view: 'globe', landmark: london })
    act(() => useCityStore.setState({ hasFailed: true }))
    expect(message()).toMatch(/couldn’t be loaded/)
    expect(useViewStore.getState().view).toBe('sky')
  })

  test('to a City gives up once someone picks something else', () => {
    answer.mockReturnValue(new Promise(() => {}))
    follow({ view: 'globe', landmark: london })
    act(() => useLandmarkStore.getState().pick('FR'))
    showList()
    expect(picked()).toBe('FR')
    expect(message()).toBeNull()
  })

  test('to a land that is not in the data is damaged', () => {
    followHash('v=1&view=globe&time=live&landmark=atlantis')
    expect(useViewStore.getState().view).toBe('sky')
    expect(message()).toMatch(/^This link is damaged or too old/)
  })

  test('is made from what is picked out, and never says where the Observer is', () => {
    useViewStore.getState().choose('globe')
    useLandmarkStore.getState().pick(london)
    render(<ShareDialog onClose={() => {}} />)
    const made = screen.getByRole<HTMLInputElement>('textbox', { name: 'Link' }).value
    expect(made).toMatch(new RegExp(`#v=1&view=globe&time=live&landmark=${london}$`))
    for (const secret of ['Secret', '51.4', '0.01', 'km']) expect(made).not.toContain(secret)
  })
})

test('a link that waits for a place does not keep planes from being looked for', () => {
  useObserverStore.setState({ place: null })
  const getAircraft = vi.fn<() => Promise<never>>(() => new Promise(() => {}))
  const stopAircraft = startAircraft({ getAircraft })
  try {
    follow({ object: MOON })
    expect(() => act(() => useObserverStore.setState({ place: GREENWICH }))).not.toThrow()
    expect(getAircraft).toHaveBeenCalledTimes(1)
  } finally {
    stopAircraft()
  }
})
