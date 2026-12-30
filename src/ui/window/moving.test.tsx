import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { recallWindows, useWindowStore } from '../../store/window-store.ts'
import { Dialog } from '../Dialog.tsx'

const START = new DOMRect(200, 100, 400, 300)

beforeEach(() => {
  useWindowStore.getState().reset()
  // jsdom has no layout.
  vi.spyOn(HTMLDialogElement.prototype, 'getBoundingClientRect').mockReturnValue(START)
})
afterEach(() => void vi.restoreAllMocks())

const open = () =>
  render(
    <Dialog name="about" title="Title" onClose={() => {}}>
      <p>Body</p>
    </Dialog>,
  )
const dialog = () => screen.getByRole('dialog')
const title = () => screen.getByRole('heading', { name: 'Title' })

function drag(from: Element, right: number, down: number) {
  fireEvent.pointerDown(from, { pointerId: 1, button: 0, clientX: 300, clientY: 110 })
  fireEvent.pointerMove(window, { pointerId: 1, clientX: 300 + right, clientY: 110 + down })
  fireEvent.pointerUp(window, { pointerId: 1 })
}

test('dragging its title moves it, and it opens there the next time', () => {
  const { unmount } = open()
  drag(title(), 60, 40)
  expect(dialog()).toHaveStyle({ left: '260px', top: '140px' })
  expect(recallWindows().about).toEqual({ x: 260, y: 140, width: 400, height: null })
  unmount()
  open()
  expect(dialog()).toHaveStyle({ left: '260px', top: '140px' })
})

test('dragging a corner resizes it', () => {
  open()
  const corner = dialog().querySelector('[data-resize="se"]')
  if (!corner) throw new Error('No corner')
  drag(corner, 100, 50)
  expect(recallWindows().about).toEqual({ x: 200, y: 100, width: 500, height: 350 })
})

test('a click on the title, or a drag from a button, moves nothing', () => {
  open()
  drag(title(), 1, 1)
  drag(screen.getByRole('button', { name: 'Close dialog' }), 60, 40)
  expect(recallWindows()).toEqual({})
})

test('the keyboard can do all of it', async () => {
  const user = userEvent.setup()
  open()
  screen.getByRole('button', { name: 'Move and resize' }).focus()
  await user.keyboard('{ArrowRight}')
  expect(recallWindows().about).toMatchObject({ x: 224, y: 100, width: 400 })
  await user.keyboard('{Shift>}{ArrowDown}{/Shift}')
  expect(recallWindows().about).toMatchObject({ width: 400, height: 324 })
  await user.keyboard('{Enter}')
  await user.click(screen.getByRole('button', { name: 'Put on the left' }))
  expect(recallWindows().about?.x).toBeLessThan(20)
  await user.click(screen.getByRole('button', { name: 'Put back where it was' }))
  expect(recallWindows()).toEqual({})
  expect(dialog()).not.toHaveAttribute('style', expect.stringContaining('left'))
})

test('on a phone, there is nowhere to move it to', () => {
  const matchMedia = window.matchMedia.bind(window)
  vi.spyOn(window, 'matchMedia').mockImplementation(() => matchMedia('not all'))
  open()
  expect(screen.queryByRole('button', { name: 'Move and resize' })).toBeNull()
  drag(title(), 60, 40)
  expect(recallWindows()).toEqual({})
})
