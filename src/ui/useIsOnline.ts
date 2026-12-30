import { useSyncExternalStore } from 'react'

/** Whether the browser has a connection. It can be wrong when it says that it has one. */
export const useIsOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine)

function subscribe(listen: () => void) {
  window.addEventListener('online', listen)
  window.addEventListener('offline', listen)
  return () => {
    window.removeEventListener('online', listen)
    window.removeEventListener('offline', listen)
  }
}
