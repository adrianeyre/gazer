import { useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import { prefersReducedMotion } from '../store/settings-store.ts'
import { useViewStore, type View } from '../store/view-store.ts'

/**
 * The view whose scene shows. When another is opened, the browser fades from the last picture of the
 * old scene to the new one. A browser that cannot do so changes at once.
 */
export function useShownView(): View {
  const view = useViewStore((state) => state.view)
  const [shown, setShown] = useState(view)

  useEffect(() => {
    if (view === shown) return
    // With reduced motion, a view fades in by itself, and tests have no such browser.
    if (typeof document.startViewTransition !== 'function' || prefersReducedMotion()) {
      // oxlint-disable-next-line react/set-state-in-effect -- the browser decides how it changes
      setShown(view)
      return
    }
    const { ready, finished } = document.startViewTransition(() => {
      flushSync(() => setShown(view))
    })
    // Skipped, as in a hidden tab, it has still changed the view.
    ready.catch(() => {})
    finished.catch(() => {})
  }, [shown, view])

  return shown
}
