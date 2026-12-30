import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { STREAMS } from '../../data/cameras/addresses.ts'
import { useAppearanceStore } from '../../store/appearance-store.ts'
import { useCameraStore } from '../../store/camera-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { stubImages } from '../../store/goes-images.fixture.ts'
import { NO_PICTURES, useGoesStore } from '../../store/goes-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { recallWindows, useWindowStore } from '../../store/window-store.ts'
import { LandmarkCard } from '../card/LandmarkCard.tsx'
import { ObjectCard } from '../card/ObjectCard.tsx'
import { MenuControl } from '../menu/MenuControl.tsx'
import { cameraState } from './camera-state.ts'
import { CameraWindow } from './CameraWindow.tsx'

const NOW = Date.parse('2026-12-29T18:06:00Z')
const MINUTE = 60_000

let images: ReturnType<typeof stubImages>

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, shouldAdvanceTime: true })
  images = stubImages()
  useClockStore.getState().returnToLive()
  // Greenwich's clocks agree with UTC in winter, and Tokyo's never do.
  useObserverStore.setState({
    place: { name: 'Tokyo', latitude: 35.68, longitude: 139.69, heightKm: 0 },
  })
  useGoesStore.setState({ pictures: { 'goes-19': NO_PICTURES, 'goes-18': NO_PICTURES } })
})
afterEach(() => {
  act(() => {
    useCameraStore.getState().close()
    useSelectionStore.getState().clear()
    useSettingsStore.getState().reset()
    useAppearanceStore.getState().reset()
    useClockStore.getState().returnToLive()
    useWindowStore.getState().reset()
  })
  useObserverStore.setState({ place: null })
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
const press = (name: string | RegExp) => user.click(screen.getByRole('button', { name }))
const show = (camera: 'iss' | 'goes-19' | 'goes-18') =>
  act(() => useCameraStore.getState().show(camera))
const players = () => document.querySelectorAll('iframe')
const moveClock = () => act(() => useClockStore.getState().jump(new Date('2027-01-01T00:00:00Z')))
const later = (minutes: number) => act(() => vi.advanceTimersByTimeAsync(minutes * MINUTE))

function setOnline(isOnline: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline)
  act(() => void window.dispatchEvent(new Event(isOnline ? 'online' : 'offline')))
}

const picture = () => screen.queryByRole('img', { name: /The whole Earth from GOES-19/ })

async function openPicture() {
  render(<CameraWindow />)
  show('goes-19')
  await later(0)
}

const select = (catalogueNumber: number) =>
  act(() => useSelectionStore.getState().select({ kind: 'satellite', catalogueNumber }))

async function openPage() {
  render(
    <>
      <MenuControl />
      <CameraWindow />
    </>,
  )
  await press('Menu')
  await press('Cameras')
  return screen.getByRole('dialog', { name: 'Cameras' })
}

/** What the camera says. The window has a place of its own for messages, which is empty here. */
const said = () =>
  screen
    .getAllByRole('status')
    .map(({ textContent }) => textContent)
    .join('')

test.each([
  ['iss', { isLive: true, isKidMode: false, isOnline: true }, 'ready'],
  ['iss', { isLive: false, isKidMode: false, isOnline: false }, 'scrubbed'],
  ['iss', { isLive: true, isKidMode: false, isOnline: false }, 'offline'],
  ['iss', { isLive: true, isKidMode: true, isOnline: true }, 'kid'],
  ['goes-19', { isLive: true, isKidMode: true, isOnline: true }, 'ready'],
] as const)('%s with %j is %s', (camera, situation, state) => {
  expect(cameraState(camera, situation)).toBe(state)
})

describe('the window', () => {
  test('takes the focus, does not block the page, and gives the focus back', async () => {
    render(
      <>
        <button type="button">Before</button>
        <CameraWindow />
      </>,
    )
    screen.getByRole('button', { name: 'Before' }).focus()
    show('iss')
    const camera = screen.getByRole('dialog', { name: 'ISS camera' })
    expect(camera).toHaveAttribute('aria-modal', 'false')
    expect(within(camera).getByRole('heading', { name: 'ISS camera' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'Before' })).toHaveFocus()
  })

  test('has only one camera, and another takes its place', () => {
    render(<CameraWindow />)
    show('iss')
    show('goes-18')
    expect(screen.getAllByRole('dialog')).toEqual([
      screen.getByRole('dialog', { name: 'GOES-18 camera' }),
    ])
  })

  test('Escape outside it closes an open card first', async () => {
    render(
      <>
        <ObjectCard />
        <CameraWindow />
      </>,
    )
    act(() => useSelectionStore.getState().select({ kind: 'body', name: 'Saturn' }))
    show('iss')
    act(() => screen.getByRole('heading', { name: 'ISS camera' }).blur())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'Saturn' })).toBeNull()
    expect(screen.getByRole('dialog')).toBeVisible()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  test('Escape outside it closes the card of a Landmark first too', async () => {
    render(
      <>
        <CameraWindow />
        <LandmarkCard />
      </>,
    )
    show('iss')
    act(() => useLandmarkStore.getState().pick('FR'))
    act(() => screen.getByRole('region', { name: 'France' }).blur())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('region', { name: 'France' })).toBeNull()
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  test('the keyboard moves and resizes it, and it is remembered', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(200, 100, 400, 460),
    )
    render(<CameraWindow />)
    show('iss')
    act(() => screen.getByRole('button', { name: 'Move and resize' }).focus())
    await user.keyboard('{ArrowRight}')
    expect(recallWindows().camera).toMatchObject({ x: 224, y: 100 })
    await user.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(recallWindows().camera).toMatchObject({ width: 424 })
    // It is never smaller than YouTube allows, with its title and credit.
    await user.keyboard('{Shift>}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{/Shift}')
    expect(recallWindows().camera?.height).toBeGreaterThanOrEqual(436)
  })
})

describe('the video from the ISS', () => {
  beforeEach(() => {
    render(<CameraWindow />)
    show('iss')
  })

  test('has no player until someone presses play, and one after that', async () => {
    expect(players()).toHaveLength(0)
    expect(screen.getByRole('img', { name: /drawn by Gazer/ })).toBeVisible()
    expect(screen.getByRole('dialog')).toHaveTextContent(/YouTube stores data on this device/)
    await press('Play video')
    expect(players()).toHaveLength(1)
    const [player] = players()
    expect(player?.src).toMatch(
      `https://www.youtube-nocookie.com/embed/${STREAMS.inside}?autoplay=1`,
    )
    expect(player).toHaveAttribute('referrerpolicy', 'strict-origin')
    expect(screen.queryByRole('button', { name: 'Play video' })).toBeNull()
  })

  test('changes stream in one player, and links to the one that is chosen', async () => {
    await press('Play video')
    await user.click(screen.getByRole('radio', { name: 'Looking forward' }))
    expect(players()).toHaveLength(1)
    expect(players()[0]?.src).toContain(STREAMS.forward)
    expect(screen.getByRole('link', { name: /Open on YouTube/ })).toHaveAttribute(
      'href',
      `https://www.youtube.com/watch?v=${STREAMS.forward}`,
    )
  })

  test('choosing a stream does not play it', async () => {
    await user.click(screen.getByRole('radio', { name: 'Looking forward' }))
    expect(players()).toHaveLength(0)
  })

  test('is asked for again after closing', async () => {
    await press('Play video')
    await press('Close')
    expect(players()).toHaveLength(0)
    show('iss')
    expect(players()).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Play video' })).toBeVisible()
  })

  test('stops when the clock moves, says why, and has a way back', async () => {
    await press('Play video')
    moveClock()
    expect(players()).toHaveLength(0)
    expect(said()).toMatch(/stopped, because the clock moved/)
    await press('Back to live')
    expect(players()).toHaveLength(0)
    expect(screen.getByRole('button', { name: 'Play video' })).toBeVisible()
  })

  test('is gone in Kid mode, with a simple reason', async () => {
    await press('Play video')
    act(() => useSettingsStore.getState().change({ kidMode: true }))
    expect(players()).toHaveLength(0)
    expect(said()).toMatch(/isn’t in Kid mode/)
    expect(screen.queryByRole('button', { name: 'Play video' })).toBeNull()
    expect(screen.queryByRole('link', { name: /YouTube/ })).toBeNull()
  })

  test('says when there is no connection', async () => {
    await press('Play video')
    setOnline(false)
    expect(players()).toHaveLength(0)
    expect(said()).toMatch(/need a connection/)
  })

  test('warns about its light before the button, but only in the red night theme', () => {
    expect(screen.queryByText(/spoil your eyes/)).toBeNull()
    act(() => useAppearanceStore.getState().change({ isRed: true }))
    const warning = screen.getByText(/spoil your eyes/)
    const play = screen.getByRole('button', { name: 'Play video' })
    expect(warning.compareDocumentPosition(play)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  test('explains a blue screen, a black one and a recording, and credits NASA', () => {
    const camera = screen.getByRole('dialog')
    for (const words of [/Blue screen/, /Black screen/, /Not always live/, /Video: NASA/]) {
      expect(camera).toHaveTextContent(words)
    }
  })
})

test('a dialog removes the player, and the window says so', async () => {
  render(
    <>
      <MenuControl />
      <CameraWindow />
    </>,
  )
  show('iss')
  await press('Play video')
  await press('Menu')
  expect(players()).toHaveLength(0)
  expect(screen.getByText(/another window had to cover it/)).toBeInTheDocument()
})

describe('the pictures from GOES', () => {
  test('say when they were taken, in the time of the place', async () => {
    await openPicture()
    expect(said()).toMatch('Loading the latest picture')
    await images.load()
    expect(picture()).toHaveAttribute('src', expect.stringContaining('678x678'))
    // 17:50 in UTC is already the next day in Tokyo.
    expect(screen.getByRole('dialog')).toHaveTextContent(/Taken at 02:50 .*, 16 minutes ago/)
    expect(screen.getByRole('dialog')).toHaveTextContent(/Picture: CIRA\/NOAA/)
    expect(screen.getByRole('dialog')).toHaveTextContent(/Not for forecasting/)
    expect(screen.getByRole('dialog')).toHaveTextContent(/City lights .* stored background/)
  })

  test('come again every ten minutes while someone can see them', async () => {
    await openPicture()
    await images.load()
    await later(9)
    expect(images.asked).toHaveLength(1)
    await later(1)
    expect(images.asked).toHaveLength(2)
    await images.load()
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    act(() => void document.dispatchEvent(new Event('visibilitychange')))
    await later(30)
    expect(images.asked).toHaveLength(2)
  })

  test('come only when asked for while the browser saves data', async () => {
    vi.stubGlobal('navigator', Object.assign(navigator, { connection: { saveData: true } }))
    await openPicture()
    await images.load()
    await later(30)
    expect(images.asked).toHaveLength(1)
    expect(screen.getByRole('dialog')).toHaveTextContent(/only when you ask/)
    await press('Look for a newer one')
    expect(images.asked).toHaveLength(2)
    Object.assign(navigator, { connection: undefined })
  })

  test('are marked as old after an hour', async () => {
    await openPicture()
    await images.load()
    expect(screen.queryByText(/more than an hour old/)).toBeNull()
    vi.setSystemTime(NOW + 50 * MINUTE)
    act(() => useClockStore.setState({ time: new Date() }))
    expect(screen.getByText(/more than an hour old/)).toBeVisible()
  })

  test('stay after a failure, which says when it tries again', async () => {
    await openPicture()
    await images.load()
    await later(10)
    await images.refuseAll()
    expect(picture()).toBeVisible()
    expect(said()).toMatch(/couldn’t get a newer picture.* will try again at 03:26/)
    expect(screen.getByRole('button', { name: 'Look for a newer one' })).toBeDisabled()
  })

  test('leave a message when none has ever come', async () => {
    await openPicture()
    await images.refuseAll()
    expect(picture()).toBeNull()
    expect(said()).toMatch('The picture couldn’t be loaded.')
  })

  test('are larger for whoever asks, and say how much that downloads', async () => {
    await openPicture()
    await images.load()
    await press(/Larger pictures \(about 2.5 MB each\)/)
    await images.load()
    expect(picture()).toHaveAttribute('src', expect.stringContaining('1808x1808'))
    expect(images.asked.join()).not.toMatch(/5424|10848/)
  })

  test('go away when the clock moves', async () => {
    await openPicture()
    await images.load()
    moveClock()
    expect(picture()).toBeNull()
    expect(said()).toMatch('Cameras only show now.')
  })
})

describe('on a card', () => {
  test.each([
    [25544, 'Watch its camera', 'ISS camera'],
    [60133, 'See its latest picture', 'GOES-19 camera'],
    [51850, 'See its latest picture', 'GOES-18 camera'],
  ])('%i has a button for it', async (number, button, title) => {
    render(
      <>
        <ObjectCard />
        <CameraWindow />
      </>,
    )
    select(number)
    await press(button)
    expect(screen.getByRole('dialog', { name: title })).toBeVisible()
  })

  test('no other satellite does, even another part of the ISS', () => {
    render(<ObjectCard />)
    select(49_044)
    expect(screen.queryByRole('button', { name: /camera|picture/ })).toBeNull()
  })

  test('has the way back instead, while the clock is Scrubbed', async () => {
    render(<ObjectCard />)
    select(25_544)
    moveClock()
    expect(screen.queryByRole('button', { name: 'Watch its camera' })).toBeNull()
    expect(screen.getByText('Cameras only show now.')).toBeVisible()
    await press('Back to live')
    expect(screen.getByRole('button', { name: 'Watch its camera' })).toBeVisible()
  })

  test('Kid mode has a button for the pictures, and none for the ISS', () => {
    act(() => useSettingsStore.getState().change({ kidMode: true }))
    render(<ObjectCard />)
    select(25_544)
    expect(screen.queryByRole('button', { name: /camera/ })).toBeNull()
    select(60_133)
    expect(screen.getByRole('button', { name: 'See its photo of Earth' })).toBeVisible()
  })
})

describe('in the menu', () => {
  test('all three are there without a place or any orbits, and say what they show', async () => {
    useObserverStore.setState({ place: null })
    const page = await openPage()
    const items = within(page).getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent('Live video')
    expect(items[1]).toHaveTextContent('Latest picture')
    await press('See GOES-18’s picture')
    expect(screen.getByRole('dialog', { name: 'GOES-18 camera' })).toBeVisible()
    expect(screen.queryByRole('dialog', { name: 'Cameras' })).toBeNull()
  })

  test('Kid mode has only the pictures, and says why', async () => {
    act(() => useSettingsStore.getState().change({ kidMode: true }))
    const page = await openPage()
    expect(within(page).getAllByRole('listitem')).toHaveLength(2)
    expect(page).toHaveTextContent(/plays on YouTube/)
    expect(within(page).queryByRole('button', { name: /ISS/ })).toBeNull()
  })

  test('there is only the way back while the clock is Scrubbed', async () => {
    moveClock()
    const page = await openPage()
    expect(within(page).queryByRole('button', { name: /Watch|See/ })).toBeNull()
    await press('Back to live')
    expect(within(page).getByRole('button', { name: 'Watch the ISS' })).toBeVisible()
  })
})
