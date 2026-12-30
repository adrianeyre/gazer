import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { ErrorBoundary } from './ErrorBoundary.tsx'

afterEach(() => vi.restoreAllMocks())

function Broken(): never {
  throw new Error('broken on purpose')
}

test('a crash shows a friendly message and a way to reload', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {}) // React reports the crash here.

  render(
    <ErrorBoundary>
      <Broken />
    </ErrorBoundary>,
  )

  expect(screen.getByRole('heading', { name: 'Something went wrong' })).toBeVisible()
  expect(screen.getByRole('button', { name: 'Reload Gazer' })).toBeVisible()
  expect(screen.queryByText(/broken on purpose/)).not.toBeInTheDocument()
})

test('the app shows as normal when nothing crashes', () => {
  render(<ErrorBoundary>The sky</ErrorBoundary>)

  expect(screen.getByText('The sky')).toBeVisible()
})
