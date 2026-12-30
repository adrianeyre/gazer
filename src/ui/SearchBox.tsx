// oxlint-disable jsx-a11y/prefer-tag-over-role -- a native list of options cannot be searched like this
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

interface Props<T> {
  label: string
  /** What the list of matches is, for a screen reader. */
  listLabel: string
  query: string
  onQuery: (query: string) => void
  /** What to list for the query, best first. */
  matches: readonly T[]
  keyOf: (match: T) => string
  /** What each option shows. */
  children: (match: T) => ReactNode
  onChoose: (match: T) => void
  /** How the search went, in words. */
  status: string
}

/** A text box that suggests matches as someone types. It takes the focus when it first appears. */
export function SearchBox<T>({
  label,
  listLabel,
  query,
  onQuery,
  matches,
  keyOf,
  children,
  onChoose,
  status,
}: Props<T>) {
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)
  const [active, setActive] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  const shown = isOpen ? matches : []
  const isExpanded = shown.length > 0

  // A dialog that is only just opening gives it the focus itself.
  useEffect(() => input.current?.focus(), [])

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    // Enter and the arrows belong to the keyboard's own suggestions while a letter is composed.
    if (event.nativeEvent.isComposing) return
    const match = shown[active]
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!isExpanded) {
        setIsOpen(true)
        return
      }
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((active + step + shown.length) % shown.length)
    } else if (event.key === 'Enter' && match) {
      event.preventDefault()
      onChoose(match)
    } else if (event.key === 'Escape' && isExpanded) {
      // Close the suggestions, and leave the dialog open.
      event.preventDefault()
      setIsOpen(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={`${id}-input`} className="font-semibold">
        {label}
      </label>
      <input
        ref={input}
        data-first-focus
        id={`${id}-input`}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isExpanded}
        aria-controls={`${id}-list`}
        aria-activedescendant={isExpanded ? `${id}-${active}` : undefined}
        aria-describedby={`${id}-status`}
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => {
          onQuery(event.target.value)
          setIsOpen(true)
          setActive(0)
        }}
        onKeyDown={handleKey}
        className="rounded-lg border border-ink/40 bg-ink/5 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      />
      <div
        id={`${id}-list`}
        role="listbox"
        aria-label={listLabel}
        hidden={!isExpanded}
        className="max-h-64 overflow-y-auto rounded-lg border border-ink/20 bg-ink/5"
      >
        {shown.map((match, index) => (
          // The input keeps the focus and handles the keys, as a combobox should.
          // oxlint-disable-next-line jsx-a11y/click-events-have-key-events
          <div
            key={keyOf(match)}
            id={`${id}-${index}`}
            ref={index === active ? scrollIntoView : null}
            role="option"
            tabIndex={-1}
            aria-selected={index === active}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChoose(match)}
            className="group cursor-pointer px-4 py-2 hover:bg-ink/10 aria-selected:bg-accent aria-selected:text-on-accent"
          >
            {children(match)}
          </div>
        ))}
      </div>
      <output id={`${id}-status`} className="text-sm text-muted">
        {status}
      </output>
    </div>
  )
}

/** The second line of an option. */
export function OptionDetail({ children }: { children: ReactNode }) {
  return (
    <span className="block text-sm text-muted group-aria-selected:text-on-accent">{children}</span>
  )
}

/** Does nothing in a browser or test without layout. */
function scrollIntoView(option: HTMLElement | null) {
  option?.scrollIntoView?.({ block: 'nearest' })
}
