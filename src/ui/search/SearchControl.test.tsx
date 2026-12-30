import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { LOW_ORBIT } from '../../data/satellites/sightings.fixture.ts'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import type { SatelliteKind } from '../../data/satellites/satellite-kind.ts'
import type { SatelliteInfo } from '../../data/satellites/satellite.ts'
import { useAimStore } from '../../store/aim-store.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { readCities } from '../../data/cities/cities.ts'
import { useCityStore } from '../../store/city-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { ObjectCard } from '../card/ObjectCard.tsx'
import { findObjects, listFindable } from './find-objects.ts'
import { SearchControl } from './SearchControl.tsx'

const NOON = new Date('2026-12-29T12:00:00Z').getTime()
const tracks = updateTracks(new Map(), [makeAircraft({ latitude: 51.7 })], NOON)
const satellite = (
  catalogueNumber: number,
  name: string,
  kind: SatelliteKind = 'otherSatellites',
) =>
  [
    catalogueNumber,
    { catalogueNumber, name, kind, isBright: true, fetchedAt: NOON, path: LOW_ORBIT },
  ] satisfies [number, SatelliteInfo]
const satellites = new Map([
  satellite(25544, 'ISS', 'spaceStations'),
  satellite(20580, 'HST'),
  satellite(44714, 'STARLINK-1008', 'starlink'),
  satellite(28474, 'NAVSTAR 56 (USA 180)', 'navigation'),
  satellite(100_000, 'SARAMAGO'),
])

describe('matching', () => {
  const all = listFindable(satellites, tracks)
  const first = (query: string) => findObjects(all, query)[0]

  test.each([
    ['jupiter', 'Jupiter', 'Planet'],
    ['neptune', 'Neptune', 'Planet'],
    ['earth', 'Earth', 'Planet'],
    ['SUN', 'Sun', 'Our star'],
    ['moon', 'Moon', 'Earth’s moon'],
    ['betel', 'Betelgeuse', 'Star'],
    ['orion', 'Orion', 'Constellation'],
    ['major', 'Canis Major', 'Constellation'],
    ['bootes', 'Boötes', 'Constellation'],
    ['iss', 'ISS', 'Space station'],
    ['space station', 'ISS', 'Space station'],
    ['hubble', 'HST', 'Satellite'],
    ['starlink 1008', 'STARLINK-1008', 'Starlink satellite'],
    ['usa 180', 'NAVSTAR 56 (USA 180)', 'Navigation satellite'],
    ['44714', 'STARLINK-1008', 'Starlink satellite'],
    ['#25544', 'ISS', 'Space station'],
    ['100000', 'SARAMAGO', 'Satellite'],
    ['baw 123', 'BAW123', 'Plane'],
    ['w12', 'BAW123', 'Plane'],
    ['g-test', 'BAW123', 'Plane'],
  ])('%s finds %s', (query, name, kind) => {
    expect(first(query)).toMatchObject({ name, kind })
  })

  test('nothing typed, or nothing like it, finds nothing', () => {
    expect(findObjects(all, '  ')).toEqual([])
    expect(findObjects(all, 'zzz')).toEqual([])
    // Part of a catalogue number would match far too many.
    expect(findObjects(all, '4471')).toEqual([])
  })
})

async function searchFor(query: string) {
  const user = userEvent.setup()
  render(
    <>
      <SearchControl />
      <ObjectCard />
    </>,
  )
  await user.click(screen.getByRole('button', { name: 'Search' }))
  if (query) await user.type(screen.getByRole('combobox', { name: 'Name or callsign' }), query)
  return user
}

describe('the search', () => {
  const fetching = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.useFakeTimers({ now: NOON, toFake: ['Date'] })
    vi.stubGlobal('fetch', fetching)
    useObserverStore
      .getState()
      .choosePlace({ name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 })
    useClockStore.getState().returnToLive()
    useLayerStore.setState(useLayerStore.getInitialState())
    useAircraftStore.setState({ tracks })
  })
  afterEach(() => {
    act(() => useSelectionStore.getState().clear())
    useAimStore.getState().stop()
    useClockStore.getState().returnToLive()
    useObserverStore.getState().forgetPlace()
    useAircraftStore.setState(useAircraftStore.getInitialState())
    fetching.mockReset()
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  test('turns the view to what is chosen, opens its card and asks for nothing but the City list', async () => {
    const user = await searchFor('sun')
    await user.keyboard('{Enter}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Sun' })).toHaveFocus()
    expect(useAimStore.getState().aim).toMatchObject({
      kind: 'turn',
      to: { azimuth: expect.closeTo(179.4, 0), elevation: expect.closeTo(15.3, 0) },
    })
    for (const [address] of fetching.mock.calls) expect(address).toMatch(/cities.*\.txt/)
  })

  test('for something below the horizon says so, with its next rise, and leaves the view', async () => {
    const user = await searchFor('jupiter')
    await user.keyboard('{Enter}')
    expect(screen.getByRole('region', { name: 'Jupiter' })).toBeVisible()
    expect(screen.getByText(/Not overhead at the moment. Next rise: \d\d:\d\d/)).toBeVisible()
    expect(useAimStore.getState().aim).toBeNull()
  })

  test('switches on whatever hides what is chosen', async () => {
    useLayerStore.getState().toggle('aircraft')
    const user = await searchFor('baw123')
    await user.click(screen.getByRole('option', { name: /BAW123/ }))
    expect(useLayerStore.getState().aircraft).toBe(true)
    expect(screen.getByRole('region', { name: 'BAW123' })).toBeVisible()
  })

  test('finds no planes while the clock is Scrubbed, and says why', async () => {
    useClockStore.getState().pause()
    await searchFor('baw123')
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
    expect(screen.getByText(/Planes can be found only when time is live/)).toBeVisible()
  })

  test('downloads the City list once someone types, and not before', async () => {
    const answer = Promise.withResolvers<Response>()
    fetching.mockReturnValue(answer.promise)
    const user = await searchFor('')
    expect(fetching).not.toHaveBeenCalled()
    await user.keyboard('fra')
    expect(fetching).toHaveBeenCalledOnce()
    // The rest is there already.
    expect(screen.getByRole('option', { name: /^France/ })).toBeVisible()
    expect(screen.getByText(/Cities are still loading/)).toBeVisible()
    // The next test must be able to ask again.
    answer.resolve(new Response('', { status: 503 }))
    expect(await screen.findByText(/Cities couldn’t be loaded/)).toBeVisible()
  })

  test('says so if the City list cannot be downloaded', async () => {
    fetching.mockRejectedValue(new TypeError('Failed to fetch'))
    await searchFor('france')
    expect(await screen.findByText(/Cities couldn’t be loaded/)).toBeVisible()
    expect(screen.getByRole('option', { name: /^France/ })).toBeVisible()
  })

  describe('for a Landmark', () => {
    const PARIS = 'Paris\t\tÎle-de-France\tFR\t48.85\t2.35\t35\t1s1y3\t2138551\tEurope/Paris\tC'
    const TEXAS = 'Paris\t\tTexas\tUS\t33.66\t-95.56\t180\t2t43c\t24171\tAmerica/Chicago'

    beforeEach(() => {
      const list = readCities(`${PARIS}\n${TEXAS}\n`)
      const byId = new Map(list.map(({ city }) => [city.id, city]))
      useCityStore.setState({ list, byId })
    })
    afterEach(() => {
      act(() => {
        useLandmarkStore.getState().clear()
        useViewStore.getState().choose('sky')
        useLayerStore.getState().reset()
      })
      useCityStore.setState(useCityStore.getInitialState())
    })

    test('tells two with one name apart, and opens the globe from the keyboard', async () => {
      useLayerStore.getState().toggle('cities')
      const user = await searchFor('paris')
      const options = screen.getAllByRole('option').map((option) => option.textContent)
      expect(options).toEqual([
        'ParisCapital City in Île-de-France, France',
        'ParisCity in Texas, United States',
      ])
      await user.keyboard('{ArrowDown}{Enter}')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(useViewStore.getState().view).toBe('globe')
      expect(useLandmarkStore.getState().picked).toBe(`city:${parseInt('2t43c', 36)}`)
      expect(useLayerStore.getState().cities).toBe(true)
    })

    test.each(['sky', 'globe', 'solar'] as const)(
      'opens a Country from the %s view',
      async (view) => {
        useViewStore.getState().choose(view)
        const user = await searchFor('ivory coast')
        await user.keyboard('{Enter}')
        expect(useViewStore.getState().view).toBe('globe')
        expect(useLandmarkStore.getState().picked).toBe('CI')
      },
    )
  })
})
