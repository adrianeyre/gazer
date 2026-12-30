import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { makeAircraft } from '../../data/aircraft/aircraft.fixture.ts'
import { updateTracks } from '../../data/aircraft/aircraft-track.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { recallLog, useSpottedStore } from '../../store/spotted-store.ts'
import { ObjectCard } from '../card/ObjectCard.tsx'
import { SpottedDialog } from './SpottedDialog.tsx'

/** The Moon is high in the night sky then, and Jupiter has not risen at noon. */
const NIGHT = Date.parse('2026-12-30T02:00:00Z')
const NOON = Date.parse('2026-12-29T12:00:00Z')
const GREENWICH = { name: 'Secret Village', latitude: 51.4779, longitude: 0.0123, heightKm: 0 }
const MOON = { kind: 'body', name: 'Moon' } as const
const PLANE = { kind: 'aircraft', id: 'abc123', name: 'BAW123' } as const

beforeEach(() => {
  vi.useFakeTimers({ now: NIGHT, toFake: ['Date'] })
  vi.stubGlobal('fetch', () => Promise.resolve(new Response('{}', { status: 404 })))
  useObserverStore.setState({ place: GREENWICH })
})
afterEach(() => {
  act(() => {
    useSelectionStore.getState().clear()
    useClockStore.getState().returnToLive()
  })
  localStorage.clear()
  useSpottedStore.setState(recallLog())
  useObserverStore.setState({ place: null })
  useAircraftStore.setState(useAircraftStore.getInitialState())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function open(object: SkyObject, time = NIGHT) {
  vi.setSystemTime(time)
  useClockStore.getState().returnToLive()
  render(<ObjectCard />)
  act(() => useSelectionStore.getState().select(object))
}
const button = () => screen.queryByRole('button', { name: /I spotted it$/ })

describe('“I spotted it”', () => {
  test('is there only when the object is Overhead and time is Live', () => {
    open(MOON)
    expect(button()).toBeVisible()
    act(() => useClockStore.getState().pause())
    expect(button()).toBeNull()
    act(() => useClockStore.getState().returnToLive())
    expect(button()).toBeVisible()
  })

  test('is not there for something below the horizon', () => {
    open({ kind: 'body', name: 'Jupiter' }, NOON)
    expect(button()).toBeNull()
  })

  test('is there for something that is Overhead but not Visible', () => {
    open({ kind: 'body', name: 'Venus' }, NOON)
    expect(screen.getByText(/can’t be seen/)).toBeVisible()
    expect(button()).toBeVisible()
  })

  test('adds a plane by its type and callsign, and says so with any Badge', async () => {
    useAircraftStore.setState({
      tracks: updateTracks(new Map(), [makeAircraft({ latitude: 51.7 })], NIGHT),
    })
    open(PLANE)
    await userEvent.click(button()!)
    expect(screen.getByText('A320, BAW123 is in your Spotted Log.')).toBeVisible()
    expect(screen.getByText('You earned a Badge: First flight!')).toBeVisible()
    expect(recallLog().entries).toEqual([
      {
        what: { kind: 'aircraft', typeCode: 'A320', callsign: 'BAW123', isHelicopter: false },
        count: 1,
        lastAt: NIGHT,
      },
    ])
  })

  test('counts again once the card has been opened again, but not twice for two presses', async () => {
    open(MOON)
    await userEvent.dblClick(button()!)
    expect(button()).toHaveAttribute('aria-disabled', 'true')
    expect(recallLog().entries[0]?.count).toBe(1)
    act(() => useSelectionStore.getState().clear())
    act(() => useSelectionStore.getState().select(MOON))
    await userEvent.click(button()!)
    expect(screen.getByText(/You’ve spotted it 2 times/)).toBeVisible()
    // It was earned the first time.
    expect(screen.queryByText(/You earned a Badge/)).toBeNull()
  })

  test.each([
    ['full', 'setItem', 'QuotaExceededError'],
    ['blocked', 'setItem', 'SecurityError'],
  ] as const)('says that it was not saved when storage is %s', async (_, method, error) => {
    open(MOON)
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException('', error)
    })
    await userEvent.click(button()!)
    expect(screen.getByText(/^This wasn’t saved/)).toBeVisible()
    expect(screen.queryByText(/You earned a Badge/)).toBeNull()
    expect(useSpottedStore.getState().entries).toEqual([])
    // It may work the next time.
    vi.restoreAllMocks()
    await userEvent.click(button()!)
    expect(screen.getByText('The Moon is in your Spotted Log.')).toBeVisible()
  })

  test('keeps nothing about where the Observer is', async () => {
    open(MOON)
    await userEvent.click(button()!)
    const kept = localStorage.getItem('gazer:spotted') ?? ''
    expect(kept).toContain('Moon')
    expect(kept).not.toMatch(/Secret|51\.|0\.0123|latitude|longitude|azimuth|elevation/)
  })
})

const show = () => render(<SpottedDialog onClose={() => {}} />)

/** What the log says about one Badge. */
function badge(name: string) {
  const item = screen.getByText(name).closest('li')
  if (!item) throw new Error(`No ${name}`)
  return within(item)
}

const pictureOf = (name: string) => screen.getByText(name).closest('li')?.querySelector('img')

describe('the Spotted Log', () => {
  test('says that it stays on the device, and what removes it', () => {
    show()
    expect(screen.getByText(/stays on this device.*Clearing your browser’s data/)).toBeVisible()
    expect(screen.getByText(/^Nothing here yet/)).toBeVisible()
  })

  test('lists what was spotted and when, and deletes it', async () => {
    useSpottedStore.getState().spot(MOON)
    useSpottedStore.getState().spot(MOON)
    show()
    expect(screen.getByText(/^Spotted 2 times, last /)).toBeVisible()
    await userEvent.click(screen.getByRole('button', { name: 'Delete Moon' }))
    expect(screen.getByText('Moon was deleted.')).toBeVisible()
    expect(screen.getByText(/^Nothing here yet/)).toBeVisible()
    expect(recallLog().entries).toEqual([])
    expect(screen.getByRole('heading', { name: 'What you’ve spotted' })).toHaveFocus()
  })

  test('says so when an entry cannot be deleted', async () => {
    useSpottedStore.getState().spot(MOON)
    show()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('', 'SecurityError')
    })
    await userEvent.click(screen.getByRole('button', { name: 'Delete Moon' }))
    expect(screen.getByText(/^This couldn’t be deleted/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Delete Moon' })).toBeVisible()
  })

  test('shows all eight Badges, with how to earn each and how far it has come', () => {
    useSpottedStore.getState().spot(MOON)
    useSpottedStore.getState().spot({ kind: 'body', name: 'Mars' })
    show()
    expect(screen.getByText('1 of 8 earned')).toBeVisible()
    expect(badge('Moon gazer').getByText(/^Earned Wed 30 Dec 2026$/)).toBeVisible()
    expect(badge('Planet hunter').getByText('1 of 5')).toBeVisible()
    expect(badge('Plane spotter').getByText('0 of 10')).toBeVisible()
    expect(badge('Plane spotter').getByText('Spot 10 different planes')).toBeVisible()
  })
  test('a Badge is in colour once it is earned, and grey and dim until then', () => {
    useSpottedStore.getState().spot(MOON)
    show()
    expect(pictureOf('Moon gazer')).not.toHaveClass('grayscale')
    expect(pictureOf('Astronaut wave')).toHaveClass('grayscale', 'opacity-55')
  })
})
