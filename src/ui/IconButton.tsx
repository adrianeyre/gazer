import type { ComponentProps } from 'react'

interface Props extends ComponentProps<'button'> {
  /** What it does. It shows when the pointer rests on it, and a screen reader says it. */
  name: string
}

/** A button inside a window that is only an icon. */
export function IconButton({ name, className = '', ...props }: Props) {
  return (
    <button
      type="button"
      aria-label={name}
      title={name}
      className={`grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-muted hover:bg-ink/10 hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink aria-expanded:bg-ink/10 aria-expanded:text-ink aria-pressed:bg-accent aria-pressed:text-on-accent pointer-coarse:size-11 kid:size-13 ${className}`}
      {...props}
    />
  )
}
