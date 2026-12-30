import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { LookArea } from '../scene/LookArea.tsx'
import { START_FIELD_OF_VIEW } from '../scene/look-direction.ts'
import { useLookStore } from '../store/look-store.ts'
import { recallCorrection, usePhoneStore } from '../store/phone-store.ts'
import { PhoneControl } from './PhoneControl.tsx'

const HEIGHT = 600

let now = 0

/** Sends an iPhone's readings for this many milliseconds, held still. */
function hold(accuracy: number, forMs = 0) {
  act(() => {
    for (let ms = 0; ms <= forMs; ms += 100) {
      now += 100
      const values = {
        alpha: 0,
        beta: 90,
        gamma: 0,
        webkitCompassHeading: 0,
        webkitCompassAccuracy: accuracy,
      }
      window.dispatchEvent(Object.assign(new Event('deviceorientation'), values))
    }
  })
}

function renderSky() {
  render(
    <>
      <LookArea>sky</LookArea>
      <PhoneControl />
    </>,
  )
  const sky = screen.getByRole('application')
  // jsdom has no layout and no pointer capture.
  Object.defineProperty(sky, 'clientHeight', { value: HEIGHT })
  sky.setPointerCapture = () => {}
  return sky
}

async function startPointing(answer: PermissionState = 'granted') {
  vi.stubGlobal('DeviceOrientationEvent', { requestPermission: async () => answer })
  const user = userEvent.setup()
  const sky = renderSky()
  await user.click(screen.getByRole('button', { name: 'Point your phone' }))
  if (answer === 'granted') hold(10)
  return { user, sky }
}

async function startFixing() {
  const started = await startPointing()
  await started.user.click(screen.getByRole('button', { name: 'Fix compass' }))
  return started
}

function drag(sky: HTMLElement, right: number, down: number) {
  fireEvent.pointerDown(sky, { pointerId: 1, clientX: 300, clientY: 300 })
  fireEvent.pointerMove(sky, { pointerId: 1, clientX: 300 + right, clientY: 300 + down })
  fireEvent.lostPointerCapture(sky, { pointerId: 1 })
}

const phone = () => usePhoneStore.getState()
const look = () => useLookStore.getState()

beforeEach(() => {
  now = 0
  vi.spyOn(performance, 'now').mockImplementation(() => now)
  localStorage.clear()
  usePhoneStore.setState(usePhoneStore.getInitialState())
  useLookStore.setState({
    direction: { azimuth: 180, elevation: 0 },
    roll: 0,
    fieldOfView: START_FIELD_OF_VIEW,
  })
})

afterEach(() => {
  phone().stop()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('pointing the phone', () => {
  test('is switched on and off by a button, which leaves the horizon level', async () => {
    const { user } = await startPointing()
    expect(phone().status).toBe('on')
    act(() => look().follow({ direction: { azimuth: 10, elevation: 40 }, roll: 30 }))

    await user.click(screen.getByRole('button', { name: 'Stop pointing' }))
    expect(phone()).toMatchObject({ status: 'off', attitude: null })
    expect(look()).toMatchObject({ direction: { azimuth: 10, elevation: 40 }, roll: 0 })
  })

  test('explains when permission is refused, and dragging still works', async () => {
    const { user, sky } = await startPointing('denied')
    expect(screen.getByRole('alert')).toHaveTextContent(/isn’t allowed.*still drag/)

    drag(sky, 100, 0)
    expect(look().direction.azimuth).toBeCloseTo(180 - (100 * START_FIELD_OF_VIEW) / HEIGHT)

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByRole('alert')).toBeEmptyDOMElement()
  })

  test('explains when there is no sensor', async () => {
    vi.stubGlobal('DeviceOrientationEvent', undefined)
    const user = userEvent.setup()
    renderSky()
    await user.click(screen.getByRole('button', { name: 'Point your phone' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/may have no compass.*still drag/)
  })

  test('survives an accidental touch, but a real drag or an arrow key takes over', async () => {
    const { user, sky } = await startPointing()
    drag(sky, 10, 5)
    drag(sky, 10, 5)
    drag(sky, 10, 5)
    expect(phone().status).toBe('on')
    expect(look().direction.azimuth).toBe(180)

    drag(sky, 100, 0)
    expect(phone().status).toBe('off')
    expect(look().direction.azimuth).toBeLessThan(180)

    await user.click(screen.getByRole('button', { name: 'Point your phone' }))
    hold(10)
    expect(phone().status).toBe('on')
    fireEvent.keyDown(sky, { key: 'ArrowUp' })
    expect(phone().status).toBe('off')
    expect(look().direction.elevation).toBe(5)
  })

  test('says how to help a compass that is not sure', async () => {
    await startPointing()
    expect(screen.queryByText(/figure of eight/)).not.toBeInTheDocument()
    hold(50, 3000)
    expect(screen.getByText(/Move away from metal.*figure of eight/)).toBeVisible()
    hold(10, 3000)
    expect(screen.queryByText(/figure of eight/)).not.toBeInTheDocument()
  })
})

describe('fixing the compass', () => {
  test('dragging sideways turns the sky with the finger, and is remembered', async () => {
    const { sky } = await startFixing()
    drag(sky, 100, 60)
    expect(phone().correction).toBeCloseTo(-10)
    expect(recallCorrection()).toBeCloseTo(-10)
    expect(screen.getByText('10° left')).toBeVisible()
    // The phone still decides the rest.
    expect(phone().status).toBe('on')
    expect(look().direction).toEqual({ azimuth: 180, elevation: 0 })
  })

  test('follows the finger when the phone leans, and high in the sky', async () => {
    const { sky } = await startFixing()
    act(() => look().follow({ direction: { azimuth: 0, elevation: 0 }, roll: 90 }))
    // The top of the view leans to the left, so down the screen is to the right in the sky.
    drag(sky, 0, 50)
    expect(phone().correction).toBeCloseTo(-5)

    act(() => look().follow({ direction: { azimuth: 0, elevation: 60 }, roll: 0 }))
    drag(sky, -25, 0)
    expect(phone().correction).toBeCloseTo(0)
  })

  test('goes the short way across the opposite of north', () => {
    phone().correctBy(170)
    phone().correctBy(20)
    expect(phone().correction).toBe(-170)
    expect(recallCorrection()).toBe(-170)
  })

  test('works with buttons and arrow keys, and can be reset', async () => {
    const { user, sky } = await startFixing()
    await user.click(screen.getByRole('button', { name: 'Turn right' }))
    await user.click(screen.getByRole('button', { name: 'Turn right' }))
    expect(screen.getByText('2° right')).toBeVisible()
    fireEvent.keyDown(sky, { key: 'ArrowLeft' })
    fireEvent.keyDown(sky, { key: 'ArrowUp' })
    expect(phone().correction).toBeCloseTo(-3)

    await user.click(screen.getByRole('button', { name: 'Reset' }))
    expect(screen.getByText('0°')).toBeVisible()
    expect(recallCorrection()).toBe(0)
  })

  test('ends with Done or Escape, which give back the focus and keep the change', async () => {
    const { user } = await startFixing()
    await user.click(screen.getByRole('button', { name: 'Turn left' }))
    await user.click(screen.getByRole('button', { name: 'Done' }))
    const button = screen.getByRole('button', { name: 'Fix compass' })
    expect(button).toHaveFocus()
    expect(screen.queryByRole('group')).not.toBeInTheDocument()

    await user.keyboard('{Enter}')
    await user.tab()
    await user.keyboard('{Escape}')
    expect(button).toHaveFocus()
    expect(phone()).toMatchObject({ isCorrecting: false, correction: -1 })
  })

  test.each(['nonsense', 'Infinity', ''])('a remembered %j counts as none', (text) => {
    localStorage.setItem('gazer:compass-correction', text)
    expect(recallCorrection()).toBe(0)
  })
})
