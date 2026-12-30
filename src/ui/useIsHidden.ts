import { useSyncExternalStore } from 'react'

/** Whether the page is in a tab that nobody can see. */
export const useIsHidden = () =>
  useSyncExternalStore(subscribe, () => document.visibilityState === 'hidden')

function subscribe(listen: () => void) {
  document.addEventListener('visibilitychange', listen)
  // Going back to a page that the browser kept.
  window.addEventListener('pageshow', listen)
  return () => {
    document.removeEventListener('visibilitychange', listen)
    window.removeEventListener('pageshow', listen)
  }
}
