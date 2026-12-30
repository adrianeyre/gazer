import type { ComponentProps } from 'react'
import { READABLE } from './readable.ts'

interface Props extends ComponentProps<'button'> {
  /** Inside a `HudBar`, which has the backing already. */
  isInBar?: boolean
}

/** A button that sits over the sky. Its focus ring is inside, where the backing makes it clear. */
export function HudButton({ className = '', isInBar = false, ...props }: Props) {
  return (
    <button
      type="button"
      className={`pointer-events-auto flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2 font-medium focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-ink pointer-coarse:min-h-11 kid:min-h-13 kid:min-w-13 kid:px-4 kid:text-lg cramped:min-h-0 cramped:min-w-0 cramped:px-2 cramped:py-1 ${isInBar ? 'text-ink hover:bg-ink/10 aria-expanded:bg-ink/10' : `border border-ink/15 hover:bg-raised aria-expanded:bg-raised ${READABLE}`} ${className}`}
      {...props}
    />
  )
}
