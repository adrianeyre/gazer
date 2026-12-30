import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeAll } from 'vitest'

afterEach(cleanup)

// A test of the tour opens it for itself. Anywhere else, it would only be in the way.
localStorage.setItem('gazer:tour', 'done')
// By then, the test's own imports have read it.
beforeAll(() => localStorage.removeItem('gazer:tour'))

// jsdom has no way to open or close a dialog. Browsers also trap the focus, which this does not.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.open = true
}
HTMLDialogElement.prototype.close = function close() {
  if (!this.open) return
  this.open = false
  this.dispatchEvent(new Event('close'))
}
