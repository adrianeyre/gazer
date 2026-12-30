import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import { useAircraftStore } from '../store/aircraft-store.ts'
import { usePlanesNoticeStore } from '../store/planes-notice-store.ts'
import { useTourStore } from '../store/tour-store.ts'
import { PlanesNotice } from './PlanesNotice.tsx'

afterEach(() => {
  act(() => {
    useAircraftStore.setState({ answeredAt: null })
    usePlanesNoticeStore.setState({ isRead: false })
    useTourStore.setState({ isOpen: false })
  })
  localStorage.clear()
})

const answer = () => act(() => useAircraftStore.setState({ answeredAt: Date.now() }))
const notice = () => screen.getByRole('status')

test('it says whose the planes are once they arrive, and only until it is read', async () => {
  render(<PlanesNotice />)
  expect(notice()).toBeEmptyDOMElement()
  answer()
  expect(notice()).toHaveTextContent(/AvioADSB.*90 minutes/)
  await userEvent.click(screen.getByRole('button', { name: 'Got it' }))
  expect(notice()).toBeEmptyDOMElement()
  expect(localStorage.getItem('gazer:planes-notice')).toBe('read')
})

test('it waits behind the tour and other messages', () => {
  act(() => useTourStore.setState({ isOpen: true }))
  answer()
  const { rerender } = render(<PlanesNotice />)
  expect(notice()).toBeEmptyDOMElement()
  act(() => useTourStore.setState({ isOpen: false }))
  rerender(<PlanesNotice isWaiting />)
  expect(notice()).toBeEmptyDOMElement()
  rerender(<PlanesNotice />)
  expect(notice()).toHaveTextContent(/AvioADSB/)
})
