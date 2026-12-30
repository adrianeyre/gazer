import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import FACTS from '../../data/landmarks/facts.json?raw'
import { CONTINENTS, LANDS } from '../../data/landmarks/landmarks.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { DISPUTED } from '../../text/disputed.ts'
import ANTARCTICA from '../../text/stories/antarctica.json?raw'
import { LandmarkCard } from './LandmarkCard.tsx'

const NOW = Date.parse('2026-12-29T18:00:00Z')
/** Which files cannot be loaded. */
let broken: string[] = []

const answer = (url: string) => {
  if (broken.some((name) => url.includes(name))) throw new TypeError('Failed to fetch')
  return new Response(url.includes('facts') ? FACTS : ANTARCTICA)
}

beforeEach(() => {
  // What is loaded once stays loaded, so each test needs its own.
  broken = []
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string) => Promise<Response>>(async (url) => answer(url)),
  )
  useClockStore.getState().returnToLive()
  useObserverStore
    .getState()
    .choosePlace({ name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 })
})
afterEach(() => {
  act(() => {
    useLandmarkStore.getState().clear()
    useSettingsStore.getState().reset()
    useClockStore.getState().returnToLive()
    useObserverStore.getState().forgetPlace()
  })
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

async function open(id: string) {
  render(<LandmarkCard />)
  act(() => useLandmarkStore.getState().pick(id))
  await waitFor(() => expect(screen.queryByText('Loading the facts…')).not.toBeInTheDocument())
}
/** What stands beside a label. */
const read = (label: string) => screen.queryByText(label)?.nextElementSibling?.textContent ?? null
const labels = () => screen.getAllByRole('term').map(({ textContent }) => textContent)

async function findProblems() {
  const { violations } = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  })
  return violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html ?? ''}`)
}

// This one is first, before the facts are kept.
test('if the facts cannot be loaded, it says so, and they can be asked for again', async () => {
  broken = ['facts']
  await open('FR')
  expect(screen.getByRole('alert')).toHaveTextContent('The facts couldn’t be loaded.')
  expect(screen.getByRole('heading', { name: 'France' })).toBeVisible()
  broken = []
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('Paris')).toBeVisible()
})

test('if a story cannot be loaded, it says so, and the facts still show', async () => {
  broken = ['antarctica']
  await open('antarctica')
  expect(await screen.findByText(/The story couldn’t be loaded/)).toBeVisible()
  expect(read('Highest point')).toBe('Mount Vinson, 4,892 m')
  expect(screen.queryByRole('heading', { name: 'Learn more' })).not.toBeInTheDocument()
  broken = []
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('heading', { name: 'Learn more' })).toBeVisible()
})

test('a Country has its flag and its facts, in a sensible order', async () => {
  await open('FR')
  const card = screen.getByRole('region', { name: 'France' })
  expect(card).toHaveFocus()
  expect(within(card).getByRole('img', { name: 'Flag: France' })).toBeVisible()
  expect(within(card).getByText('Country')).toBeVisible()
  expect(labels()).toEqual([
    'Capital',
    'Continent',
    'Population',
    'Area',
    'Languages',
    'Currency',
    'Local time',
    'Time zones',
    'Highest point',
    'Neighbours',
  ])
  expect(read('Capital')).toBe('Paris')
  expect(read('Population')).toMatch(/^\d+(\.\d)? million \(20\d\d\)$/)
  expect(read('Local time')).toBe('19:00')
  expect(read('Time zones')).toBe('Central European Standard Time (UTC+1)')
  // No story yet, so nothing about one.
  expect(screen.queryByRole('heading', { name: 'Learn more' })).not.toBeInTheDocument()
  expect(await findProblems()).toEqual([])
})

test('a continent and a neighbour open their own cards', async () => {
  await open('FR')
  await userEvent.click(screen.getByRole('button', { name: 'Spain' }))
  expect(screen.getByRole('region', { name: 'Spain' })).toHaveFocus()
  await screen.findByText('Madrid')
  await userEvent.click(screen.getByRole('button', { name: 'Europe' }))
  expect(screen.getByRole('region', { name: 'Europe' })).toHaveFocus()
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('region', { name: 'Europe' })).not.toBeInTheDocument()
})

test('local time follows the clock, and says whose it is if there are several', async () => {
  await open('AU')
  expect(read('Local time')).toBe('05:00 (Wed 30 Dec 2026) in Canberra')
  expect(read('Time zones')).toMatch(/^\d different times, from UTC\+8 to UTC\+11$/)
  act(() => useClockStore.getState().jump(new Date('2026-07-01T00:00:00Z')))
  // The card may only just have begun to listen to the clock.
  await waitFor(() => expect(read('Local time')).toBe('10:00 in Canberra'))
})

test('areas and heights follow the units', async () => {
  await open('FR')
  expect(read('Area')).toMatch(/^\d{3},\d{3} km²$/)
  expect(read('Highest point')).toMatch(/^Mont Blanc, 4,8\d\d m$/)
  act(() => useSettingsStore.getState().change({ units: 'imperial' }))
  expect(read('Area')).toMatch(/^\d{3},\d{3} square miles$/)
  expect(read('Highest point')).toMatch(/^Mont Blanc, 15,7\d\d ft$/)
})

test('a Country with several Capitals says what each is for', async () => {
  await open('ZA')
  expect(read('Capitals')).toBe(
    'Pretoria (seat of government)Cape Town (parliament)Bloemfontein (highest courts)',
  )
})

test('a Country with no land neighbours says so', async () => {
  await open('FJ')
  expect(read('Neighbours')).toBe('None by land')
})

test('a Country in two continents says so', async () => {
  await open('TR')
  expect(read('Continent')).toBe('Asia, and partly Europe')
})

test('a Territory says which Country it belongs to, and explains the rule', async () => {
  await open('GL')
  expect(read('Belongs to')).toBe('Denmark')
  expect(screen.getByText('It runs most of its own affairs.')).toBeVisible()
  expect(screen.getByText(/member or an observer state of the United Nations/)).toBeVisible()
  expect(await findProblems()).toEqual([])
})

test('a disputed Territory says so first, and who governs and claims it', async () => {
  await open('FK')
  expect(screen.getByText('Its status is disputed.').parentElement).toHaveTextContent(
    'Its status is disputed. The United Kingdom governs it. Argentina claims it too',
  )
  expect(labels()).not.toContain('Belongs to')
  // Its flag is not one of those that every side accepts.
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
  expect(screen.getByText(/takes no side/)).toBeVisible()
  expect(await findProblems()).toEqual([])
})

test('there are words for every disputed Territory, and for no other land', () => {
  const disputed = LANDS.filter((land) => land.kind === 'territory' && land.tie === 'disputed')
  expect(Object.keys(DISPUTED).toSorted()).toEqual(disputed.map(({ id }) => id).toSorted())
})

test.each(CONTINENTS.filter(({ id }) => id !== 'antarctica'))(
  '$name has its facts',
  async ({ id, name }) => {
    await open(id)
    expect(screen.getByRole('region', { name })).toBeVisible()
    expect(labels()).toEqual([
      'Area',
      'Population',
      'Countries',
      'Largest Country',
      'Highest point',
      'Longest river',
    ])
    expect(screen.getByText(/Some places teach five or six/)).toBeVisible()
    expect(await findProblems()).toEqual([])
  },
)

test('Antarctica leaves out what it has none of, and has its story', async () => {
  await open('antarctica')
  expect(labels()).toEqual(['Area', 'Highest point'])
  const story = await screen.findByRole('region', { name: 'Learn more' })
  expect(story).toHaveTextContent('about 2 km thick')
  expect(within(story).getAllByRole('link').length).toBeGreaterThan(0)
  expect(await findProblems()).toEqual([])
  act(() => useSettingsStore.getState().change({ units: 'imperial' }))
  expect(story).toHaveTextContent('over a mile thick')
})

test('Kid mode has fewer details, in short words', async () => {
  useSettingsStore.getState().change({ kidMode: true })
  await open('FR')
  expect(labels()).toEqual([
    'Capital city',
    'Continent',
    'People',
    'People speak',
    'Time there',
    'Highest place',
    'Next door',
  ])
  act(() => useLandmarkStore.getState().pick('antarctica'))
  expect(await screen.findByText(/emperor penguin dads/)).toBeVisible()
  expect(screen.getByText(/Some schools count five or six/)).toBeVisible()
  act(() => useLandmarkStore.getState().pick('TW'))
  expect(screen.getByText(/China says it is part of China/)).toBeVisible()
})
