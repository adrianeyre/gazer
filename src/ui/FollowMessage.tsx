import { useEffect } from 'react'
import { useAimStore } from '../store/aim-store.ts'
import { READABLE } from './readable.ts'

const SHOWN_FOR_MS = 8000

/** Says why the view stopped following something. */
export function FollowMessage() {
  const message = useAimStore((state) => state.message)
  const dismiss = useAimStore((state) => state.dismissMessage)

  useEffect(() => {
    if (message === null) return undefined
    const timer = setTimeout(dismiss, SHOWN_FOR_MS)
    return () => clearTimeout(timer)
  }, [message, dismiss])

  return (
    // It is here even when empty, because a screen reader reads out only what changes inside it.
    <output
      className={
        message
          ? `max-w-sm rounded-2xl border border-ink/15 px-4 py-2.5 text-sm shadow-window ${READABLE}`
          : 'sr-only'
      }
    >
      {message}
    </output>
  )
}
