import type { Icon } from './icons.tsx'
import { READABLE } from './readable.ts'

interface Props<T extends string> {
  /** What is being chosen, for a screen reader. It must differ from any other on the page. */
  label: string
  options: readonly (readonly [value: T, name: string, picture?: Icon])[]
  chosen: T
  onChoose: (value: T) => void
  className?: string
}

/** A choice of one from a few, all in view. */
export function Segments<T extends string>({
  label,
  options,
  chosen,
  onChoose,
  className = '',
}: Props<T>) {
  return (
    <fieldset
      className={`pointer-events-auto flex max-w-full shrink-0 flex-wrap gap-0.5 rounded-2xl border border-ink/15 p-0.75 cramped:p-0 ${READABLE} ${className}`}
    >
      <legend className="sr-only">{label}</legend>
      {options.map(([value, name, Picture]) => (
        <label
          key={value}
          className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 font-medium not-has-checked:hover:bg-ink/10 has-checked:bg-accent has-checked:text-on-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink kid:min-h-12 kid:text-lg cramped:min-h-0 cramped:px-2"
        >
          <input
            type="radio"
            name={label}
            checked={chosen === value}
            onChange={() => onChoose(value)}
            className="sr-only"
          />
          {Picture && <Picture className="max-sm:hidden" />}
          {name}
        </label>
      ))}
    </fieldset>
  )
}
