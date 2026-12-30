import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import { usePerformanceStore } from '../store/performance-store.ts'
import { useSettingsStore } from '../store/settings-store.ts'
import { PerformanceNotice } from './PerformanceNotice.tsx'

afterEach(() => {
  act(() => {
    useSettingsStore.getState().reset()
    usePerformanceStore.setState({ isSuggested: false, wasSuggested: false })
  })
  localStorage.clear()
})

const suggest = () => act(() => usePerformanceStore.getState().suggest())
const notice = () => screen.getByRole('status')

test('the suggestion can be taken', async () => {
  render(<PerformanceNotice />)
  expect(notice()).toBeEmptyDOMElement()
  suggest()
  expect(notice()).toHaveTextContent(/running slowly/)
  await userEvent.click(screen.getByRole('button', { name: 'Turn it on' }))
  expect(useSettingsStore.getState().performanceMode).toBe(true)
  expect(notice()).toBeEmptyDOMElement()
})

test('it comes only once, even after a reload', async () => {
  render(<PerformanceNotice />)
  suggest()
  await userEvent.click(screen.getByRole('button', { name: 'No thanks' }))
  suggest()
  expect(notice()).toBeEmptyDOMElement()
  expect(useSettingsStore.getState().performanceMode).toBe(false)
  expect(localStorage.getItem('gazer:performance-suggested')).toBe('yes')
})

test('nobody who has it on already is asked', () => {
  useSettingsStore.getState().change({ performanceMode: true })
  render(<PerformanceNotice />)
  suggest()
  expect(notice()).toBeEmptyDOMElement()
})

test('it waits behind another message', () => {
  const { rerender } = render(<PerformanceNotice isWaiting />)
  suggest()
  expect(notice()).toBeEmptyDOMElement()
  rerender(<PerformanceNotice />)
  expect(notice()).toHaveTextContent(/running slowly/)
})
