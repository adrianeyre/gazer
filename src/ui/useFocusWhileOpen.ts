import { useEffect } from 'react'

/** Moves the focus to a window that does not block the page, and back to where it was at the end. */
export function useFocusWhileOpen(opened: { current: HTMLElement | null }) {
  useEffect(() => {
    const before = document.activeElement
    const element = opened.current
    // After a touch, browsers would draw the ring that is meant for people with a keyboard.
    const isTouch = window.matchMedia('(pointer: coarse)').matches
    element?.focus({ preventScroll: true, ...(isTouch && { focusVisible: false }) })
    return () => {
      // Only if closing it would lose it.
      const isLost =
        document.activeElement === document.body || element?.contains(document.activeElement)
      if (!isLost) return
      if (before instanceof HTMLElement && before !== document.body && before.isConnected) {
        before.focus()
      } else {
        document.querySelector<HTMLElement>('[role="application"]')?.focus()
      }
    }
  }, [opened])
}
