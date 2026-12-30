import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import CITIES from '../../data/cities/cities.txt?raw'
import { readCities } from '../../data/cities/cities.ts'
import { useCityStore } from '../../store/city-store.ts'
import { CITIES_AT_ONCE, useLandmarkListStore } from '../../store/landmark-list-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { MenuControl } from '../menu/MenuControl.tsx'
import { listLandmarks } from './list-landmarks.ts'

const list = readCities(CITIES)
const byId = new Map(list.map(({ city }) => [city.id, city]))

beforeEach(() => {
  useCityStore.setState({ list, byId, hasFailed: false })
  useViewStore.getState().choose('globe')
})
afterEach(() => {
  act(() => {
    useLandmarkListStore.setState(useLandmarkListStore.getInitialState())
    useLandmarkStore.getState().clear()
    useSelectionStore.getState().clear()
    useViewStore.getState().choose('sky')
  })
  useCityStore.setState(useCityStore.getInitialState())
  useLayerStore.getState().reset()
  vi.unstubAllGlobals()
})

async function openList() {
  render(<MenuControl />)
  await userEvent.click(screen.getByRole('button', { name: 'Menu' }))
  await userEvent.click(screen.getByRole('button', { name: 'Landmarks' }))
  // It is downloaded the first time.
  await screen.findByRole('dialog', { name: 'Landmarks' })
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (name: string | RegExp) => userEvent.click(button(name))
const heading = (level: number, name: string | RegExp) =>
  screen.getByRole('heading', { level, name })
const citiesOf = (land: string) =>
  within(screen.getByRole('list', { name: `Cities in ${land}` })).getAllByRole('button')
const narrow = (words: string) => userEvent.type(screen.getByLabelText('Narrow the list'), words)
const picked = () => useLandmarkStore.getState().picked

test('has every Landmark that the globe has, each once', () => {
  const continents = listLandmarks(list)
  const lands = continents.flatMap((continent) => continent.lands)
  expect(continents).toHaveLength(7)
  expect(lands.flatMap(({ cities }) => cities)).toHaveLength(list.length)
  expect(new Set(lands.map(({ key }) => key)).size).toBe(lands.length)
  // "The Gambia" is under G.
  const africa = continents[0]?.lands.map(({ name }) => name) ?? []
  expect(africa.indexOf('The Gambia')).toBe(africa.indexOf('Gabon') + 1)
})

test('the menu offers it only while the globe is open', async () => {
  useViewStore.getState().choose('sky')
  render(<MenuControl />)
  await userEvent.click(button('Menu'))
  expect(screen.queryByRole('button', { name: 'Landmarks' })).toBeNull()
})

describe('going through it', () => {
  test('goes from continent to Country to City, with a heading for each', async () => {
    await openList()
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(7)
    await press(/^Europe/)
    expect(button(/^Europe/)).toHaveAttribute('aria-expanded', 'true')
    expect(heading(4, /^France/)).toBeVisible()
    await press(/^France/)
    expect(heading(5, 'Cities in France')).toBeVisible()
    expect(button(/^Paris Capital\. Île-de-France\. 2,140,000 people$/)).toBeVisible()
  })

  test.each([
    ['About Europe', 'europe'],
    ['About France', 'FR'],
    [/^Lyon/, 'city:2996944'],
  ])('%s opens its card on the globe', async (name, id) => {
    useLayerStore.getState().toggle('cities')
    await openList()
    await press(/^Europe/)
    await press(/^France/)
    await press(name)
    expect(picked()).toBe(id)
    expect(screen.queryByRole('dialog')).toBeNull()
    // Whatever is chosen shows, even if it was switched off.
    expect(useLayerStore.getState().cities).toBe(id.startsWith('city:'))
  })

  test('shows only some of a long list, and goes on from there', async () => {
    await openList()
    await press(/^North America/)
    await press(/^United States \d/)
    expect(citiesOf('United States')).toHaveLength(CITIES_AT_ONCE)
    await press('Show more Cities in United States')
    expect(citiesOf('United States')).toHaveLength(2 * CITIES_AT_ONCE)
    expect(citiesOf('United States')[CITIES_AT_ONCE]).toHaveFocus()
  })

  test('the arrow keys, Home and End move between Cities', async () => {
    await openList()
    await press(/^Europe/)
    await press(/^France/)
    const rows = citiesOf('France')
    rows[0]?.focus()
    await userEvent.keyboard('{ArrowDown}{ArrowDown}')
    expect(rows[2]).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    expect(rows[1]).toHaveFocus()
    await userEvent.keyboard('{End}')
    expect(rows.at(-1)).toHaveFocus()
    await userEvent.keyboard('{Home}{Enter}')
    expect(picked()).toBe('city:2988507')
  })
})

describe('narrowing it', () => {
  test('shows what matches, under its headings', async () => {
    await openList()
    await narrow('reykjavik')
    expect(await screen.findByText('1 match.')).toBeVisible()
    expect(heading(3, 'Europe')).toBeVisible()
    expect(heading(4, 'Iceland')).toBeVisible()
    await press(/^Reykjavík/)
    expect(picked()).toBe('city:3413829')
  })

  test('shows no more than there is room for, and says so', async () => {
    await openList()
    await narrow('sa')
    expect(await screen.findByText(/^Showing \d+ of [\d,]+ matches/)).toBeVisible()
    expect(heading(4, 'Samoa')).toBeVisible()
  })

  test('says when there is nothing', async () => {
    await openList()
    await narrow('zzzz')
    expect(await screen.findByText(/^Nothing found/)).toBeVisible()
  })
})

describe('coming back from a card', () => {
  test('closing the card opens the list where it was', async () => {
    await openList()
    await press(/^Europe/)
    await press(/^France/)
    await press(/^Lyon/)
    act(() => useLandmarkStore.getState().clear())
    expect(button(/^Lyon/)).toHaveFocus()
    // A link on the first card leads to another, and closing that comes back too.
    await userEvent.keyboard('{Enter}')
    act(() => useLandmarkStore.getState().pick('FR'))
    act(() => useLandmarkStore.getState().clear())
    expect(button(/^Lyon/)).toHaveFocus()
  })

  test('but not once someone has gone on to something else', async () => {
    await openList()
    await press(/^Europe/)
    await press('About Europe')
    act(() => useSelectionStore.getState().select({ kind: 'satellite', catalogueNumber: 25_544 }))
    act(() => useSelectionStore.getState().clear())
    expect(screen.queryByRole('dialog')).toBeNull()

    act(() => useLandmarkListStore.getState().open())
    await press(/^Asia/)
    await press('About Asia')
    act(() => useViewStore.getState().choose('sky'))
    act(() => useLandmarkStore.getState().clear())
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

test('without the City list, the rest works and a message says so', async () => {
  useCityStore.setState(useCityStore.getInitialState())
  const fetch = vi.fn<typeof globalThis.fetch>().mockRejectedValue(new TypeError('Failed to fetch'))
  vi.stubGlobal('fetch', fetch)
  await openList()
  expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t be loaded/)
  await press('Try again')
  expect(fetch).toHaveBeenCalledTimes(2)
  await press(/^Europe/)
  await press(/^France/)
  await press('About France')
  expect(picked()).toBe('FR')
})
