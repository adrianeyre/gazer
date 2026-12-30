import type { ReactNode } from 'react'

interface SwitchProps {
  name: string
  isOn: boolean
  isDisabled?: boolean
  /** The `id` of something that says more about it. */
  describedBy?: string
  onToggle: () => void
  /** Goes before the switch itself, such as a count. */
  children?: ReactNode
  className?: string
}

/** Switches something on or off. */
export function Switch({
  name,
  isOn,
  isDisabled = false,
  describedBy,
  onToggle,
  children,
  className = 'rounded-lg px-3 hover:bg-ink/10',
}: SwitchProps) {
  return (
    <label
      className={`flex min-h-10 cursor-pointer items-center gap-3 has-disabled:cursor-not-allowed has-disabled:opacity-50 pointer-coarse:min-h-11 kid:min-h-14 cramped:flex-wrap cramped:gap-x-2 cramped:px-1 ${className}`}
    >
      <span className="mr-auto">{name}</span>
      {children && (
        <span className="text-right text-sm whitespace-nowrap text-muted tabular-nums cramped:whitespace-normal">
          <span className="sr-only">, </span>
          {children}
        </span>
      )}
      {/* The knob is on the right and the track filled when it is on, so colour is not all that says so. */}
      <input
        type="checkbox"
        checked={isOn}
        disabled={isDisabled}
        aria-describedby={describedBy}
        onChange={onToggle}
        className="relative h-5.5 w-9.5 shrink-0 cursor-[inherit] appearance-none rounded-full border border-muted bg-ink/10 before:absolute before:top-1/2 before:left-0.75 before:size-3.5 before:-translate-y-1/2 before:rounded-full before:bg-muted before:transition-transform checked:border-accent checked:bg-accent checked:before:translate-x-4 checked:before:bg-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink forced-colors:appearance-auto"
      />
    </label>
  )
}
