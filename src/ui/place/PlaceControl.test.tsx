import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createAircraftSource } from '../../data/aircraft/aircraft-source.ts'
import { avioAdsb } from '../../data/aircraft/avioadsb.ts'
import { gridSquareCentre, toGridSquare } from '../../data/aircraft/grid-square.ts'
import { SLOW_AFTER_MS } from '../../data/device-place.ts'
import { createFakeStore } from '../../data/fake-store.ts'
import { deviceTimeZone } from '../../data/time-zone.ts'
import { recallPlace, useObserverStore } from '../../store/observer-store.ts'
import { PlaceControl } from './PlaceControl.tsx'

const EXACT = { latitude: 51.500729, longitude: -0.124625 }
const CITIES = [
  'London\t\tEngland\tGB\t51.51\t-0.13\t25',
  'London\t\tOntario\tCA\t42.98\t-81.23\t252',
  'Köln\tCologne\tNorth Rhine-Westphalia\tDE\t50.93\t6.95\t58',
  '',
].join('\n')

const getCurrentPosition = vi.fn<Geolocation['getCurrentPosition']>()
const fetchMock = vi.fn<typeof fetch>()

beforeEach(() => {
  useObserverStore.getState().forgetPlace()
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition },
  })
  fetchMock.mockImplementation(async () => new Response(CITIES))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.resetAllMocks()
})

const place = () => useObserverStore.getState().place
const button = (name: string | RegExp) => screen.getByRole('button', { name })

/** Answers as the browser does once permission is given. */
function grant(altitude: number | null = null) {
  const coords = {
    ...EXACT,
    altitude,
    accuracy: 20,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
    toJSON() {},
  }
  act(() => getCurrentPosition.mock.lastCall?.[0]({ coords, timestamp: 0, toJSON() {} }))
}

function fail(code: number) {
  const codes = { PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as const
  act(() => getCurrentPosition.mock.lastCall?.[1]?.({ code, message: '', ...codes }))
}

// This has to come first, because the list is downloaded only once.
test('the city list is downloaded only when the picker opens', async () => {
  render(<PlaceControl />)
  expect(screen.getByRole('dialog')).toBeVisible()
  expect(fetchMock).not.toHaveBeenCalled()

  fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }))
  fireEvent.click(button('Choose a place by hand'))
  expect(await screen.findByText(/The city list didn’t load/)).toBeVisible()
  expect(screen.getByLabelText('Coordinates')).toBeVisible()

  fireEvent.click(button('Try again'))
  expect(await screen.findByText(/Start typing a name/)).toBeVisible()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

describe('using the device’s location', () => {
  test('explains why before the browser asks', () => {
    render(<PlaceControl />)

    expect(screen.getByText(/needs a place to work out what is in the sky/)).toBeVisible()
    expect(screen.getByText(/exact position stays on this device/)).toBeVisible()
    expect(getCurrentPosition).not.toHaveBeenCalled()

    fireEvent.click(button('Use my location'))
    expect(getCurrentPosition).toHaveBeenCalledOnce()
  })

  test('granted: moves the Observer there, remembers it and closes', () => {
    render(<PlaceControl />)
    fireEvent.click(button('Use my location'))
    expect(screen.getByText('Finding your location…')).toBeVisible()
    grant(120)

    const expected = { ...EXACT, heightKm: 0.12, timeZone: deviceTimeZone(), name: 'Your location' }
    expect(place()).toEqual(expected)
    expect(recallPlace()).toEqual(expected)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(button(/Your location/)).toBeVisible()
  })

  test.each([
    ['refused', 1, /isn’t allowed to use your location/],
    ['unavailable', 2, /couldn’t work out where it is/],
    ['timed out', 3, /taking a while/],
  ])('%s: a friendly message offers choosing by hand', (_, code, message) => {
    render(<PlaceControl />)
    fireEvent.click(button('Use my location'))
    fail(code)

    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(screen.getByRole('alert')).toHaveTextContent(/choose a place by hand/)
    expect(button('Choose a place by hand')).toBeVisible()
    expect(button('Try my location again')).toBeVisible()
    expect(place()).toBeNull()
  })

  test('a browser without location gets the same offer', () => {
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: undefined })
    render(<PlaceControl />)
    fireEvent.click(button('Use my location'))
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn’t work out where it is/)
  })

  describe('when no answer comes', () => {
    beforeEach(() => {
      vi.useFakeTimers()
      render(<PlaceControl />)
      fireEvent.click(button('Use my location'))
      act(() => {
        vi.advanceTimersByTime(SLOW_AFTER_MS)
      })
    })

    test('offers choosing by hand, but still accepts a late answer', () => {
      expect(screen.getByRole('alert')).toHaveTextContent(/taking a while/)
      grant()
      expect(place()).toMatchObject(EXACT)
    })

    test('ignores a late answer once someone is choosing by hand', () => {
      fireEvent.click(button('Choose a place by hand'))
      expect(screen.getByLabelText('City or town')).toHaveFocus()
      grant()
      expect(place()).toBeNull()
    })
  })

  test('the exact position appears in no request, only its Grid Square', async () => {
    const beacon = vi.fn<Navigator['sendBeacon']>()
    Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: beacon })
    const openXhr = vi.spyOn(XMLHttpRequest.prototype, 'open')
    render(<PlaceControl />)
    fireEvent.click(button('Use my location'))
    grant()
    fetchMock.mockImplementation(async () => new Response('{"ac":[]}'))

    const chosen = place()
    if (!chosen) throw new Error('No place was chosen')
    const square = toGridSquare(chosen)
    await createAircraftSource(avioAdsb, createFakeStore()).getAircraft(square, 'sky')

    expect(openXhr).not.toHaveBeenCalled()
    expect(beacon).not.toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledOnce()
    const centre = gridSquareCentre(square)
    const request = JSON.stringify(fetchMock.mock.calls)
    expect(request).toContain(`/${centre.latitude.toFixed(4)}/${centre.longitude.toFixed(4)}/`)
    expect(request).not.toContain('51.50')
    expect(request).not.toContain('0.12')
  })
})

async function openPicker() {
  const user = userEvent.setup()
  render(<PlaceControl />)
  await user.click(button('Choose a place by hand'))
  const input = screen.getByRole('combobox', { name: 'City or town' })
  await screen.findByText(/Start typing a name/)
  return { user, input }
}

/** The option a screen reader would read out. */
function activeOption() {
  const id = screen.getByRole('combobox').getAttribute('aria-activedescendant')
  return id === null ? null : document.getElementById(id)
}

describe('choosing by hand', () => {
  test('a city can be found and chosen with only the keyboard', async () => {
    const { user, input } = await openPicker()
    expect(input).toHaveFocus()
    expect(input).toHaveAttribute('aria-expanded', 'false')

    await user.keyboard('lond')
    expect(input).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('2 places found.')).toBeVisible()
    const options = within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options.map((option) => option.textContent)).toEqual([
      'LondonEngland, United Kingdom',
      'LondonOntario, Canada',
    ])
    expect(activeOption()).toBe(options[0])

    await user.keyboard('{ArrowDown}')
    expect(activeOption()).toBe(options[1])
    expect(options[1]).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{ArrowDown}{ArrowUp}{Enter}')

    expect(place()).toEqual({
      name: 'London',
      latitude: 42.98,
      longitude: -81.23,
      heightKm: 0.252,
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  test('a city can be chosen by tapping it', async () => {
    const { user } = await openPicker()
    await user.keyboard('COLOGNE')
    await user.click(screen.getByRole('option', { name: /Köln \(Cologne\)/ }))
    expect(place()).toMatchObject({ name: 'Köln', latitude: 50.93 })
  })

  test('Escape closes the suggestions, and an arrow brings them back', async () => {
    const { user, input } = await openPicker()
    await user.keyboard('lon{Escape}')
    expect(input).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('dialog')).toBeVisible()
    await user.keyboard('{ArrowDown}')
    expect(input).toHaveAttribute('aria-expanded', 'true')
  })

  test('says when nothing matches', async () => {
    const { user } = await openPicker()
    await user.keyboard('zzz{Enter}')
    expect(screen.getByText(/No places found/)).toBeVisible()
    expect(place()).toBeNull()
  })

  test('coordinates can be typed, and a mistake is explained', async () => {
    const { user } = await openPicker()
    const input = screen.getByRole('textbox', { name: 'Coordinates' })
    await user.type(input, '95, 10{Enter}')
    expect(input).toBeInvalid()
    expect(input).toHaveAccessibleDescription(/latitude must be between -90 and 90/)
    expect(input).toHaveFocus()
    expect(place()).toBeNull()

    await user.clear(input)
    expect(input).toBeValid()
    await user.type(input, '-33.87, 151.2{Enter}')
    expect(place()).toEqual({
      name: '33.87° S, 151.20° E',
      latitude: -33.87,
      longitude: 151.2,
      heightKm: 0,
    })
  })
})

test('a remembered place can be cleared', async () => {
  act(() => useObserverStore.getState().choosePlace({ ...EXACT, heightKm: 0, name: 'Westminster' }))
  render(<PlaceControl />)
  // Nothing opens by itself once there is a place.
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  fireEvent.click(button('Change place. Now: Westminster'))
  fireEvent.click(button('Forget this place'))

  expect(place()).toBeNull()
  expect(recallPlace()).toBeNull()
  expect(screen.getByText('Gazer has forgotten your place.')).toBeVisible()
  await waitFor(() => expect(button('Use my location')).toHaveFocus())
})
