import { act, render, screen } from '@testing-library/react'
import { Suspense } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import { loadLater } from './load-later.ts'

afterEach(() => void vi.useRealTimers())

test('a part that cannot be loaded is asked for again, and the rest of the page stays', async () => {
  vi.useFakeTimers()
  const load = vi
    .fn<() => Promise<{ default: () => string }>>()
    .mockRejectedValueOnce(new TypeError('No connection'))
    .mockResolvedValue({ default: () => 'The part' })
  const Part = loadLater(load)
  render(
    <>
      The rest
      <Suspense fallback={null}>
        <Part />
      </Suspense>
    </>,
  )
  await act(() => vi.advanceTimersByTimeAsync(100))
  expect(load).toHaveBeenCalledTimes(1)
  expect(screen.getByText('The rest')).toBeVisible()
  await act(() => vi.advanceTimersByTimeAsync(5000))
  expect(load).toHaveBeenCalledTimes(2)
  expect(document.body).toHaveTextContent('The part')
})
