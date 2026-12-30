import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { City } from '../../data/cities/cities.ts'
import FACTS from '../../data/landmarks/facts.json'
import { useCityStore } from '../../store/city-store.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { LandmarkCard } from '../card/LandmarkCard.tsx'
import { CityCard } from './CityCard.tsx'

const PARIS: City = {
  id: 2988507,
  name: 'Paris',
  otherNames: [],
  region: 'Île-de-France',
  country: 'France',
  land: 'FR',
  population: 2_138_551,
  timeZone: 'Europe/Paris',
  isCapital: true,
  latitude: 48.85,
  longitude: 2.35,
  heightKm: 0.042,
}
const CAPE_TOWN = { ...PARIS, id: 3369157, name: 'Cape Town', land: 'ZA', country: 'South Africa' }
const LYON = { ...PARIS, id: 2996944, name: 'Lyon', region: 'Auvergne', isCapital: false }
const GIBRALTAR = { ...PARIS, id: 2411585, name: 'Gibraltar', land: null, country: 'Gibraltar' }
const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
const NOON = new Date('2026-12-29T12:00:00Z')

beforeEach(() => {
  vi.useFakeTimers({ now: NOON, toFake: ['Date'] })
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json(FACTS)))
  const all = [PARIS, CAPE_TOWN, LYON, { ...GIBRALTAR, isCapital: false }]
  useCityStore.setState({ byId: new Map(all.map((city) => [city.id, city])) })
  useClockStore.getState().returnToLive()
  useViewStore.getState().choose('globe')
  useObserverStore.getState().choosePlace(GREENWICH)
})
afterEach(() => {
  act(() => {
    useLandmarkStore.getState().clear()
    useSettingsStore.setState({ kidMode: false })
    useObserverStore.getState().forgetPlace()
    useViewStore.getState().choose('sky')
    useClockStore.getState().returnToLive()
  })
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function open({ id }: City) {
  render(<CityCard />)
  act(() => useLandmarkStore.getState().pick(`city:${id}`))
}

/** What the card says, by its labels. */
function facts(): Record<string, string> {
  const details = screen.getByRole('region', { name: 'Details' })
  const values = within(details).getAllByRole('definition')
  return Object.fromEntries(
    within(details)
      .getAllByRole('term')
      .map((term, index) => [term.textContent, values[index]?.textContent ?? '']),
  )
}

test('a Capital says what it is the Capital of', async () => {
  open(PARIS)
  expect(await screen.findByText('Capital of')).toBeVisible()
  expect(screen.getByRole('region', { name: 'Paris' })).toHaveTextContent('Capital City')
  expect(facts()).toEqual({
    'Capital of': 'France',
    Region: 'Île-de-France',
    Population: '2.14 million',
    'Height above the sea': '42 m',
    'Local time': '13:00, daytime',
    'Distance from you': '337 km',
  })
})

test('one of several Capitals says what for', async () => {
  open(CAPE_TOWN)
  expect(await screen.findByText(/parliament/)).toBeVisible()
  expect(facts()['Capital of']).toBe('South Africa (parliament)')
})

test('any other City says which Country it is in, which opens the card of that', async () => {
  open(LYON)
  expect(screen.getByRole('region', { name: 'Lyon' })).not.toHaveTextContent('Capital')
  expect(facts()).toMatchObject({ Country: 'France', Region: 'Auvergne' })
  await userEvent.click(screen.getByRole('button', { name: 'France' }))
  expect(useLandmarkStore.getState().picked).toBe('FR')
  expect(screen.queryByRole('region', { name: 'Lyon' })).not.toBeInTheDocument()
})

test('a place without a card of its own is only named', () => {
  open(GIBRALTAR)
  expect(facts().Territory).toBe('Gibraltar')
  expect(screen.queryByRole('button', { name: 'Gibraltar' })).not.toBeInTheDocument()
})

test('without an Observer there is no distance', () => {
  useObserverStore.getState().forgetPlace()
  open(LYON)
  expect(facts()).not.toHaveProperty('Distance from you')
})

test('the local time follows the clock when it is Scrubbed', () => {
  open(LYON)
  act(() => useClockStore.getState().jump(new Date('2026-06-21T23:30:00Z')))
  expect(facts()['Local time']).toBe('01:30, night')
})

test('Kid mode says less, in short words', () => {
  useSettingsStore.setState({ kidMode: true })
  open(LYON)
  expect(facts()).toEqual({
    Country: 'France',
    'Time there': '13:00, daytime',
    People: '2.14 million',
    'How far': '337 km',
  })
})

test('“See the sky from here” is the same as choosing the City by hand, and keeps the time', async () => {
  open(PARIS)
  act(() => useClockStore.getState().jump(new Date('2027-03-01T20:00:00Z')))
  const { clock } = useClockStore.getState()
  await userEvent.click(screen.getByRole('button', { name: 'See the sky from here' }))
  const { name, latitude, longitude, heightKm } = PARIS
  // What `CityPicker` gives, and nothing more.
  expect(useObserverStore.getState().place).toEqual({ name, latitude, longitude, heightKm })
  expect(useViewStore.getState().view).toBe('sky')
  expect(useClockStore.getState().clock).toEqual(clock)
  expect(currentTime().getFullYear()).toBe(2027)
  expect(screen.queryByRole('region', { name: 'Paris' })).not.toBeInTheDocument()
})

const paris = () => screen.findByRole('button', { name: 'Paris' })

describe('a City that a Country’s card names', () => {
  beforeEach(() => {
    render(
      <>
        <LandmarkCard />
        <CityCard />
      </>,
    )
    act(() => useLandmarkStore.getState().pick('FR'))
  })

  test('opens its own card', async () => {
    await userEvent.click(await paris())
    expect(screen.getByRole('region', { name: 'Paris' })).toHaveFocus()
    expect(screen.queryByRole('region', { name: 'France' })).not.toBeInTheDocument()
  })

  test('says so while the list is on its way, and if it does not come', async () => {
    const answer = Promise.withResolvers<Response>()
    vi.stubGlobal('fetch', () => answer.promise)
    useCityStore.setState({ byId: new Map(), list: null })
    await userEvent.click(await paris())
    expect(screen.getByText('Loading the City…')).toBeVisible()
    answer.resolve(new Response('', { status: 503 }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t be loaded/)
    expect(screen.getByRole('button', { name: 'Try again' })).toBeVisible()
  })
})

/** Of a continent that no other test here opens, because stories are kept once they have loaded. */
const TOKYO = { ...PARIS, id: 1850147, name: 'Tokyo', region: 'Tokyo', land: 'JP' }
const STORY = {
  standard: { metric: 'A tower 333 metres tall.', imperial: 'A tower 1,093 feet tall.' },
  kid: 'A very tall tower! It is red and white.',
  sources: [{ name: 'Wikipedia, “Tokyo”', url: 'https://en.wikipedia.org/wiki/Tokyo' }],
}
/** The facts still load as they should. */
function stubStories(answer: () => Response) {
  vi.stubGlobal('fetch', (url: string) =>
    Promise.resolve(url.includes('asia') ? answer() : Response.json(FACTS)),
  )
  useCityStore.setState({ byId: new Map([[TOKYO.id, TOKYO]]) })
}

test('if a story cannot be loaded, it says so, and the facts still show', async () => {
  stubStories(() => new Response(null, { status: 500 }))
  open(TOKYO)
  expect(await screen.findByText(/The story couldn’t be loaded/)).toBeVisible()
  expect(facts().Region).toBe('Tokyo')
})

test('a City’s story has its sources, and follows the units and Kid mode', async () => {
  stubStories(() => Response.json({ [`city:${TOKYO.id}`]: STORY }))
  open(TOKYO)
  const story = await screen.findByRole('region', { name: 'Learn more' })
  expect(story).toHaveTextContent('A tower 333 metres tall.')
  expect(within(story).getByRole('link')).toHaveAttribute('href', STORY.sources[0]?.url)
  act(() => useSettingsStore.setState({ units: 'imperial' }))
  expect(story).toHaveTextContent('A tower 1,093 feet tall.')
  act(() => useSettingsStore.setState({ units: 'metric', kidMode: true }))
  expect(story).toHaveTextContent(STORY.kid)
})

test('a City without a story has no empty heading', async () => {
  open(LYON)
  expect(await screen.findByText('Region')).toBeVisible()
  expect(screen.queryByRole('region', { name: 'Learn more' })).toBeNull()
})
