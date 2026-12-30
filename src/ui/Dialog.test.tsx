import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { Button } from './Button.tsx'
import { Dialog } from './Dialog.tsx'

const DIALOGS = import.meta.glob<string>(['./**/*.tsx', '!./**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

test('it has a title and a cross at the top, a body that scrolls, and a button at the bottom', async () => {
  const onClose = vi.fn<() => void>()
  render(
    <Dialog name="about" title="Title" onClose={onClose}>
      <p>Body</p>
    </Dialog>,
  )
  const dialog = screen.getByRole('dialog', { name: 'Title' })
  const [header, body, footer] = dialog.children
  // The last is what the mouse resizes it by.
  expect(dialog.children).toHaveLength(4)
  expect(dialog.lastElementChild).toHaveAttribute('aria-hidden', 'true')
  expect(header).toContainElement(screen.getByRole('heading', { name: 'Title' }))
  expect(footer).toContainElement(screen.getByRole('button', { name: 'Close' }))
  expect(within(dialog).getByRole('heading', { name: 'Title' })).toHaveFocus()
  // Only the body scrolls, and the keyboard can reach it.
  expect(body).toHaveClass('overflow-y-auto')
  expect(body).toHaveAttribute('tabindex', '0')
  await userEvent.click(within(dialog).getByRole('button', { name: 'Close dialog' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('it can have other buttons, and something else that takes the focus first', async () => {
  const onClose = vi.fn<() => void>()
  render(
    <Dialog
      name="about"
      title="Title"
      onClose={onClose}
      renderFooter={(close) => <Button onClick={close}>Save</Button>}
    >
      <input data-first-focus aria-label="Name" />
    </Dialog>,
  )
  expect(screen.getByRole('textbox')).toHaveFocus()
  expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  expect(onClose).toHaveBeenCalledTimes(1)
})

test('every dialog on the site is this one', () => {
  const own = Object.entries(DIALOGS).filter(([, code]) => code.includes('<dialog'))
  expect(own.map(([file]) => file)).toEqual(['./Dialog.tsx'])
})
