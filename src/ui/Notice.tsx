import type { ReactNode } from 'react'
import { READABLE } from './readable.ts'

/** Something to say over the view, which does not get in the way of using it. */
export function Notice({ children }: { children: ReactNode }) {
  return (
    // It is here even when empty, because a screen reader reads out only what changes inside it.
    <output
      className={
        children
          ? `pointer-events-auto flex max-w-sm flex-wrap items-center gap-2 rounded-2xl border border-ink/15 px-4 py-2.5 text-sm shadow-window ${READABLE}`
          : 'sr-only'
      }
    >
      {children}
    </output>
  )
}
