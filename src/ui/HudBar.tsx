import type { ReactNode } from 'react'

/**
 * Controls over the sky that belong together, on one backing. The backing is behind them and not
 * around them, because a window inside anything blurred could not leave it.
 */
export const HudBar = ({
  className = '',
  children,
}: {
  className?: string
  children: ReactNode
}) => (
  <div
    className={`relative isolate flex max-w-full gap-0.5 rounded-2xl border border-ink/15 p-0.75 before:absolute before:inset-0 before:-z-1 before:rounded-[inherit] before:bg-surface/90 before:backdrop-blur-md has-aria-expanded:z-10 cramped:flex-wrap cramped:p-0 ${className}`}
  >
    {children}
  </div>
)
