import { useId, useRef, useState } from 'react'
import { formatPosition, parseCoordinates } from '../../astro/coordinates.ts'
import type { NamedPlace } from '../../store/observer-store.ts'
import { Button } from '../Button.tsx'
import { text } from '../../text/text.ts'

/** Takes typed or pasted coordinates. */
export function CoordinatesForm({ onChoose }: { onChoose: (place: NamedPlace) => void }) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [typed, setTyped] = useState('')
  const [problem, setProblem] = useState<string | null>(null)

  function choose() {
    const parsed = parseCoordinates(typed)
    if ('problem' in parsed) {
      setProblem(parsed.problem)
      input.current?.focus()
      return
    }
    const { position } = parsed
    onChoose({ ...position, name: formatPosition(position), heightKm: 0 })
  }

  return (
    <form
      noValidate
      className="flex flex-col items-start gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        choose()
      }}
    >
      <label htmlFor={`${id}-input`} className="font-semibold">
        {text.coordinates.label}
      </label>
      <p id={`${id}-hint`} className="text-sm text-muted">
        {text.coordinates.hint}
      </p>
      <input
        ref={input}
        id={`${id}-input`}
        type="text"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={problem !== null}
        aria-describedby={problem === null ? `${id}-hint` : `${id}-problem ${id}-hint`}
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value)
          setProblem(null)
        }}
        className="w-full rounded-lg border border-ink/40 bg-ink/5 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink aria-invalid:border-problem"
      />
      <p id={`${id}-problem`} role="alert" className="text-problem">
        {problem}
      </p>
      <Button type="submit" look="other">
        {text.coordinates.use}
      </Button>
    </form>
  )
}
