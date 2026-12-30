import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { startClock, useClockStore } from '../store/clock-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { TimeControl } from './TimeControl.tsx'

// Without a Z, so that these are in the time zone of whoever runs the test, as the controls are.
const NOW = new Date('2026-12-29T18:00:00')

let stopClock = () => {}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date', 'setInterval', 'clearInterval'] })
  useClockStore.getState().returnToLive()
  stopClock = startClock()
})
afterEach(() => {
  stopClock()
  useClockStore.getState().returnToLive()
  vi.useRealTimers()
})

const summary = () => screen.getByRole('button', { name: /^Change time/ })
const button = (name: string) => screen.getByRole('button', { name })
const speed = () => {
  const { clock } = useClockStore.getState()
  return clock.mode === 'live' ? 'live' : clock.speed
}
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

async function open() {
  const user = userEvent.setup()
  render(<TimeControl />)
  await user.click(summary())
  return user
}

test('shows the date, the time and that the clock is Live', () => {
  render(<TimeControl />)
  expect(summary()).toHaveTextContent(/Live Tue 29 Dec 2026, 18:00:00/)
  wait(5000)
  expect(summary()).toHaveTextContent(/18:00:05/)
  expect(screen.queryByRole('button', { name: 'Back to live' })).not.toBeInTheDocument()
})

test('pauses, plays and goes back to live, with the keyboard', async () => {
  const user = userEvent.setup()
  render(<TimeControl />)
  await user.tab()
  await user.keyboard('{Enter}')
  await user.tab()
  await user.tab()
  expect(button('Pause')).toHaveFocus()
  await user.keyboard('{Enter}')
  expect(speed()).toBe(0)
  expect(summary()).toHaveTextContent('Scrubbed')
  wait(5000)
  expect(summary()).toHaveTextContent(/18:00:00/)

  await user.keyboard('{Enter}')
  expect(speed()).toBe(1)
  await user.click(button('Back to live'))
  expect(speed()).toBe('live')
  expect(summary()).toHaveTextContent(/18:00:05/)
})

test('changes speed in both directions, and plays again at the last speed', async () => {
  const user = await open()
  await user.click(button('Faster, or forwards'))
  expect(speed()).toBe(60)
  expect(screen.getAllByText('1 minute a second')).not.toHaveLength(0)
  await user.click(button('Slower, or backwards'))
  await user.click(button('Slower, or backwards'))
  await user.click(button('Slower, or backwards'))
  expect(speed()).toBe(-60)
  expect(screen.getAllByText('1 minute a second, backwards')).not.toHaveLength(0)
  wait(10_000)
  expect(summary()).toHaveTextContent(/17:50:00/)

  await user.click(button('Pause'))
  await user.click(button('Play'))
  expect(speed()).toBe(-60)

  for (let press = 0; press < 12; press += 1) await user.click(button('Faster, or forwards'))
  expect(speed()).toBe(86_400)
})

test('scrubs through the day', async () => {
  await open()
  const slider = screen.getByRole('slider', { name: 'Time of day' })
  expect(slider).toHaveValue('1080')
  fireEvent.change(slider, { target: { value: '65' } })
  expect(summary()).toHaveTextContent(/Scrubbed Tue 29 Dec 2026, 01:05:00/)
})

test('chooses a date and keeps the time of day', async () => {
  await open()
  const field = screen.getByLabelText('Date')
  expect(field).toHaveValue('2026-12-29')
  fireEvent.change(field, { target: { value: '1969-07-20' } })
  expect(summary()).toHaveTextContent(/20 Jul 1969, 18:00:00/)
})

test('a year that is still being typed does not move the clock', async () => {
  await open()
  const field = screen.getByLabelText('Date')
  fireEvent.change(field, { target: { value: '0020-12-29' } })
  expect(speed()).toBe('live')
  expect(field).toHaveValue('0020-12-29')
  fireEvent.change(field, { target: { value: '2027-12-29' } })
  expect(summary()).toHaveTextContent(/29 Dec 2027/)
})

const openAt = async (latitude: number, longitude: number) => {
  useObserverStore.getState().choosePlace({ name: 'There', latitude, longitude, heightKm: 0 })
  return open()
}
const jump = (time: string) => act(() => useClockStore.getState().jump(new Date(time)))
const slider = () => screen.getByRole('slider', { name: 'Time of day' })

describe('with a place, the controls go by its time zone', () => {
  afterEach(() => useObserverStore.getState().forgetPlace())

  test('in Tokyo', async () => {
    await openAt(35.6762, 139.6503)
    jump('2026-12-29T18:42:00Z')
    expect(summary()).toHaveTextContent('Wed 30 Dec 2026, 03:42:00 GMT+9')
    expect(screen.getByText(/your place’s time zone, Japan Standard Time/)).toBeVisible()
    expect(slider()).toHaveValue('222')
    fireEvent.change(slider(), { target: { value: '0' } })
    expect(useClockStore.getState().time.toJSON()).toBe('2026-12-29T15:00:00.000Z')
    fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2027-01-02' } })
    expect(useClockStore.getState().time.toJSON()).toBe('2027-01-01T15:00:00.000Z')
  })

  test('in London, where the day the clocks go back has 25 hours', async () => {
    await openAt(51.51, -0.13)
    jump('2026-10-25T01:30:00Z')
    expect(summary()).toHaveTextContent('Sun 25 Oct 2026, 01:30:00 GMT')
    expect(slider()).toHaveAttribute('max', String(25 * 60 - 1))
    expect(slider()).toHaveValue('150')
    fireEvent.change(slider(), { target: { value: '90' } })
    expect(summary()).toHaveTextContent('01:30:00 BST')
  })
})

describe('the limits', () => {
  test.each([
    ['2100-12-31T23:59:00Z', 'Faster, or forwards', /after the year 2100/],
    ['1900-01-01T00:01:00Z', 'Slower, or backwards', /before the year 1900/],
  ])('running past %s stops the clock and says why', async (start, name, reason) => {
    const user = await open()
    act(() => useClockStore.getState().jump(new Date(start)))
    for (let press = 0; press < 3; press += 1) await user.click(button(name))
    wait(60_000)
    expect(speed()).toBe(0)
    expect(screen.getByText(reason)).toBeVisible()

    await user.click(button('Back to live'))
    expect(screen.queryByText(reason)).not.toBeInTheDocument()
  })

  test.each([
    ['2500-01-01', /after the year 2100/],
    ['1800-01-01', /before the year 1900/],
  ])('choosing %s goes to the limit and says why', async (date, reason) => {
    await open()
    const field = screen.getByLabelText('Date')
    fireEvent.change(field, { target: { value: date } })
    fireEvent.blur(field)
    expect(screen.getByText(reason)).toBeVisible()
  })
})
