import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import STATIONS from '../../data/satellites/stations.fixture.csv?raw'
import { useAimStore } from '../../store/aim-store.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useObserverStore, type NamedPlace } from '../../store/observer-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { atEpoch, ISS, showStations } from '../../store/satellites.fixture.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { PassControl } from './PassControl.tsx'

const NOW = Date.parse('2026-12-29T12:00:00Z')
/** The day before the clocks go back in London. */
const OCTOBER_EPOCH = '2026-10-24T12:00:00.000000'
const OCTOBER = Date.parse('2026-10-24T12:00:00Z')
const place = (name: string, latitude: number, longitude: number): NamedPlace => ({
  name,
  latitude,
  longitude,
  heightKm: 0,
})
const GREENWICH = place('Greenwich', 51.4779, -0.0015)
const NEW_YORK = place('New York', 40.7128, -74.006)

const saved: { name: string; blob: Blob }[] = []
let stop = () => {}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  useClockStore.getState().returnToLive()
  useViewStore.getState().choose('sky')
  saved.length = 0
  let last = new Blob()
  URL.createObjectURL = (blob) => {
    if (blob instanceof Blob) last = blob
    return 'blob:pass'
  }
  URL.revokeObjectURL = () => {}
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click(
    this: HTMLAnchorElement,
  ) {
    saved.push({ name: this.download, blob: last })
  })
})

afterEach(() => {
  act(() => {
    stop()
    useSelectionStore.getState().clear()
    useAimStore.getState().stop()
    useClockStore.getState().returnToLive()
    useObserverStore.getState().forgetPlace()
  })
  stop = () => {}
  useLayerStore.setState(useLayerStore.getInitialState())
  useSatelliteStore.setState(useSatelliteStore.getInitialState())
  vi.restoreAllMocks()
  vi.useRealTimers()
})

async function open(where: NamedPlace | null, now = NOW, csv?: string, fetchedAt = now) {
  vi.setSystemTime(now)
  if (where) useObserverStore.getState().choosePlace(where)
  stop = await showStations(fetchedAt, csv)
  const user = userEvent.setup()
  render(<PassControl />)
  await user.click(screen.getByRole('button', { name: 'Visible Passes' }))
  // The worker has answered by the next tick.
  act(() => useClockStore.setState({ time: new Date() }))
  return user
}

const rows = () => screen.queryAllByRole('listitem')
const titles = () =>
  screen.queryAllByRole('button', { name: /should be visible/ }).map((button) => {
    return button.querySelector('span > span')?.textContent
  })

test('lists the coming Visible Passes, soonest first, and says what they leave out', async () => {
  await open(NEW_YORK)
  expect(titles()).toEqual([
    'ISS should be visible tomorrow at 05:20',
    'ISS should be visible on Thu 31 Dec at 04:34',
    'ISS should be visible on Thu 31 Dec at 06:07',
    'ISS should be visible on Fri 1 Jan at 05:21',
    'ISS should be visible on Sat 2 Jan at 04:35',
    'ISS should be visible on Sat 2 Jan at 06:08',
    'ISS should be visible on Sun 3 Jan at 05:21',
  ])
  expect(screen.getByText('7 Visible Passes in the next 7 days, soonest first.')).toBeVisible()
  expect(screen.getByText(/ignore cloud.*can’t say how bright/)).toBeVisible()
  expect(rows()[2]).toHaveTextContent(
    '06:07 to 06:13 GMT-5. Highest at 06:08, 30° up in the south-west. Goes from west to south-east.',
  )
})

test('says which time zone the times are in, which is that of the place', async () => {
  await open(NEW_YORK)
  expect(screen.getByText(/your place’s time zone, Eastern Standard Time/)).toBeVisible()
})

test('on the night the clocks go back, each time is what clocks there will say', async () => {
  await open(GREENWICH, OCTOBER, atEpoch(OCTOBER_EPOCH))
  // Skyfield has these start at 18:26 and 18:28 in summer time, and at 03:44 and 05:17 after it, all
  // in UTC.
  expect(titles().slice(0, 4)).toEqual([
    'SARAMAGO should be visible tonight at 19:26',
    'Tiangong should be visible tonight at 19:28',
    'ISS should be visible tonight at 03:44',
    'ISS should be visible tomorrow at 05:17',
  ])
  expect(rows()[1]).toHaveTextContent('19:28 to 19:34 BST')
  expect(rows()[2]).toHaveTextContent('03:44 to 03:48 GMT')
})

test('says so when there are none', async () => {
  // The Sun does not set there in December.
  await open(place('Halley', -75.6, -26.2))
  expect(screen.getByText('No Visible Passes in the next 7 days.')).toBeVisible()
  expect(rows()).toEqual([])
})

test('does not say more than old data can', async () => {
  await open(NEW_YORK, NOW, undefined, NOW - 5 * 86_400_000)
  expect(screen.getByText('3 Visible Passes in the next 2 days, soonest first.')).toBeVisible()
})

test('says so when its data is too old to tell', async () => {
  await open(NEW_YORK, NOW, undefined, NOW - 8 * 86_400_000)
  expect(screen.getByText(/more than 7 days old/)).toBeVisible()
})

test('says so while there are no satellites, and when they cannot be loaded', async () => {
  await open(NEW_YORK)
  act(() => useSatelliteStore.setState({ satellites: new Map() }))
  expect(screen.getByText('Loading the satellites…')).toBeVisible()
  act(() => useSatelliteStore.setState({ isUnavailable: true }))
  expect(screen.getByText(/^Satellites can’t be loaded at the moment\./)).toBeVisible()
  expect(rows()).toEqual([])
})

test('asks for a place first', async () => {
  await open(null)
  expect(screen.getByText(/Choose a place first/)).toBeVisible()
})

test('choosing a pass goes to its peak, turns the view to it and opens its card', async () => {
  useLayerStore.getState().toggle('satellites')
  useViewStore.getState().choose('globe')
  const user = await open(NEW_YORK)
  useClockStore.getState().run(3600)
  await user.click(
    screen.getByRole('button', { name: /^ISS should be visible on Thu 31 Dec at 06/ }),
  )

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  // Skyfield has the peak at 11:08:10.
  expect(Math.abs(currentTime().getTime() - Date.parse('2026-12-31T11:08:10Z'))).toBeLessThan(5000)
  expect(useClockStore.getState().clock).toMatchObject({ mode: 'scrubbed', speed: 1 })
  expect(useViewStore.getState().view).toBe('sky')
  expect(useLayerStore.getState().satellites).toBe(true)
  expect(useSelectionStore.getState().selected).toEqual(ISS)
  const { aim } = useAimStore.getState()
  if (aim?.kind !== 'turn') throw new Error('The view did not turn')
  expect(Math.abs(aim.to.azimuth - 224.9)).toBeLessThan(2)
  expect(Math.abs(aim.to.elevation - 29.6)).toBeLessThan(0.5)
})

test('one that is highest as it leaves the shadow is shown once it is out of it', async () => {
  const user = await open(NEW_YORK)
  await user.click(screen.getByRole('button', { name: /^ISS should be visible tomorrow/ }))
  const late = currentTime().getTime() - Date.parse('2026-12-30T10:20:15Z')
  expect(late).toBeGreaterThan(3000)
  expect(late).toBeLessThan(8000)
})

test('downloads a calendar file for one pass', async () => {
  const user = await open(NEW_YORK)
  const [, second] = rows()
  if (!second) throw new Error('No second pass')
  await user.click(within(second).getByRole('button', { name: /^Add to calendar.*ISS, on Thu 31/ }))
  expect(saved.map(({ name }) => name)).toEqual(['iss-2026-12-31.ics'])
  expect(saved[0]?.blob.type).toBe('text/calendar;charset=utf-8')
  expect(await saved[0]?.blob.text()).toContain('DTSTART:20261231T093400Z')
  // The list stays open for another.
  expect(rows()).toHaveLength(7)
})

test('shows 20 at first and more on request, and can show only space stations', async () => {
  const [header = '', iss = '', , , , , saramago = ''] = STATIONS.split('\r\n')
  const many = Array.from({ length: 10 }, (_, index) =>
    saramago.replace('SARAMAGO', `ROCKET ${index}`).replace(',100000,', `,${90_000 + index},`),
  )
  const user = await open(
    GREENWICH,
    OCTOBER,
    atEpoch(OCTOBER_EPOCH, [header, iss, ...many, ''].join('\r\n')),
  )
  expect(rows()).toHaveLength(20)
  await user.click(screen.getByRole('button', { name: 'Show more' }))
  expect(rows().length).toBeGreaterThan(20)

  await user.click(screen.getByRole('checkbox', { name: /Only space stations/ }))
  expect(titles().length).toBeGreaterThan(0)
  expect(titles().every((title) => title?.startsWith('ISS'))).toBe(true)
  expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
})
