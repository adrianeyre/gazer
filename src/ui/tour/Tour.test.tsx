import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useObserverStore } from '../../store/observer-store.ts'
import { usePhoneStore } from '../../store/phone-store.ts'
import { isFirstVisit, useTourStore } from '../../store/tour-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { PlaceControl } from '../place/PlaceControl.tsx'
import { Tour } from './Tour.tsx'

const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
const [PLACE, POINT, TAP] = [
  'First, where are you?',
  'Point at the sky',
  'Tap anything to see what it is',
]

const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>()
const startPhone = vi.fn<() => void>()

beforeEach(() => {
  vi.stubGlobal('navigator', Object.assign(navigator, { geolocation: { getCurrentPosition } }))
  usePhoneStore.setState({ start: startPhone })
  useTourStore.setState({ isOpen: isFirstVisit() })
})
afterEach(() => {
  act(() => useTourStore.setState({ isOpen: false }))
  useObserverStore.setState({ place: null })
  usePhoneStore.setState(usePhoneStore.getInitialState())
  localStorage.clear()
  vi.restoreAllMocks()
  getCurrentPosition.mockReset()
  startPhone.mockReset()
})

const step = (name: string | undefined) => screen.getByRole('dialog', { name: name ?? '' })
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

/** A phone has a touchscreen, and a computer has not. */
const usePhone = () =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it has all that is used
      ({
        matches: query.includes('coarse'),
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  )

test('a first visit goes through a place, pointing and tapping, and then does not see it again', async () => {
  render(<Tour />)
  expect(step(PLACE)).toHaveTextContent('Step 1 of 3')
  await press('Next')
  expect(step(POINT)).toHaveTextContent('Step 2 of 3')
  await press('Next')
  expect(step(TAP)).toHaveTextContent('Step 3 of 3')
  await press('Start looking')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(isFirstVisit()).toBe(false)
})

test('it can go back a step', async () => {
  render(<Tour />)
  await press('Next')
  await press('Back')
  expect(step(PLACE)).toBeVisible()
})

test.each([0, 1])('it can be skipped after %i steps, for good', async (steps) => {
  render(<Tour />)
  for (let taken = 0; taken < steps; taken += 1) await press('Next')
  await press('Skip the tour')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(isFirstVisit()).toBe(false)
})

test('it can be seen again', async () => {
  useObserverStore.setState({ place: GREENWICH })
  useTourStore.setState({ isOpen: false })
  useViewStore.getState().choose('globe')
  render(<Tour />)
  act(() => useTourStore.getState().start())
  expect(step(PLACE)).toBeVisible()
  // It is about the sky.
  expect(useViewStore.getState().view).toBe('sky')
  await press('Skip the tour')
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('whoever has a place already does not see it', () => {
  useObserverStore.setState({ place: GREENWICH })
  expect(isFirstVisit()).toBe(false)
})

test('nothing else asks for a place meanwhile', async () => {
  render(
    <>
      <PlaceControl />
      <Tour />
    </>,
  )
  expect(screen.getAllByRole('dialog')).toHaveLength(1)
  expect(step(PLACE)).toBeVisible()
})

describe('permissions', () => {
  test('nothing is asked for until someone presses the button in the step about it', async () => {
    usePhone()
    render(<Tour />)
    expect(getCurrentPosition).not.toHaveBeenCalled()
    await press('Use my location')
    expect(getCurrentPosition).toHaveBeenCalledTimes(1)
    expect(startPhone).not.toHaveBeenCalled()

    await press('Next')
    expect(step(POINT)).toHaveTextContent(/your phone may ask you first/)
    expect(startPhone).not.toHaveBeenCalled()
    await press('Point your phone')
    expect(startPhone).toHaveBeenCalledTimes(1)
  })

  test('choosing a place goes on to the next step', async () => {
    getCurrentPosition.mockImplementation((onPlace) =>
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it has all that is used
      onPlace({
        coords: { latitude: 51.4779, longitude: 0, altitude: null, accuracy: 10 },
        timestamp: Date.now(),
      } as GeolocationPosition),
    )
    render(<Tour />)
    await press('Use my location')
    expect(step(POINT)).toHaveTextContent('You’re looking from Your location.')
  })

  test('a computer is not asked to be held up to the sky', async () => {
    render(<Tour />)
    await press('Next')
    expect(screen.queryByRole('button', { name: 'Point your phone' })).toBeNull()
  })
})

test('the keyboard is enough, and each step is read out from its heading', async () => {
  const user = userEvent.setup()
  render(<Tour />)
  expect(screen.getByRole('heading', { name: PLACE })).toHaveFocus()
  screen.getByRole('button', { name: 'Next' }).focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('heading', { name: POINT })).toHaveFocus()
  screen.getByRole('button', { name: 'Next' }).focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('heading', { name: TAP })).toHaveFocus()
  // Moving it, the cross, the body, the demonstration, "Back" and then the main button.
  await user.tab()
  await user.tab()
  expect(screen.getByRole('button', { name: 'Close dialog' })).toHaveFocus()
  for (const _ of ['body', 'Play it again', 'Back', 'Start looking']) await user.tab()
  expect(screen.getByRole('button', { name: 'Start looking' })).toHaveFocus()
})
