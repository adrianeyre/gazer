import { registerSW } from 'virtual:pwa-register'
import { useUpdateStore } from './store/update-store.ts'

const CHECK_EVERY_MS = 60 * 60_000

/**
 * Lets the site open without a connection, and be installed. A new version waits until someone asks
 * for it, or until they have closed every tab, so that nothing changes under them.
 */
export function startPwa() {
  keepWhatWasLoaded()
  const update = registerSW({
    onNeedRefresh: () => useUpdateStore.getState().offer(() => void update(true)),
    onRegisteredSW: (_url, registration) => {
      if (!registration) return
      // An installed app can stay open for days.
      setInterval(() => {
        if (navigator.onLine) registration.update().catch(() => {})
      }, CHECK_EVERY_MS)
    },
  })
}

/**
 * On a first visit, the site downloads things before there is anything to keep them. This asks for
 * those again once there is. They come from the browser's own cache, and not over the network.
 */
export function keepWhatWasLoaded() {
  const { serviceWorker } = navigator
  if (!serviceWorker || serviceWorker.controller) return
  serviceWorker.addEventListener(
    'controllerchange',
    () => {
      const assets = `${location.origin}/assets/`
      const asked = new Set<string>()
      // It goes on watching, because some may still be on their way.
      new PerformanceObserver((list) => {
        for (const entry of list.getEntriesByType('resource')) {
          const { name: url } = entry
          // The service worker has kept whatever went through it.
          const isKept = 'workerStart' in entry && entry.workerStart !== 0
          if (isKept || asked.has(url) || !url.startsWith(assets)) continue
          asked.add(url)
          // It has to be read to the end, or a large one may never be kept. Without it, the site only
          // works less well offline.
          fetch(url)
            .then((response) => response.arrayBuffer())
            .catch(() => {})
        }
      }).observe({ type: 'resource', buffered: true })
    },
    { once: true },
  )
}
