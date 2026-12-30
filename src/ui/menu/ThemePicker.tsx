import { isLight, THEMES, useAppearanceStore, type Theme } from '../../store/appearance-store.ts'
import { text } from '../../text/text.ts'
import { CheckIcon } from '../icons.tsx'

const words = text.settings

/** The six themes, each shown in its own colours, for the mode that is chosen. */
export function ThemePicker({ onChoose }: { onChoose: () => void }) {
  const chosen = useAppearanceStore((state) => state.theme)
  const change = useAppearanceStore((state) => state.change)
  const isRed = useAppearanceStore((state) => state.isRed)
  const mode = useAppearanceStore(isLight) ? 'light' : 'dark'

  return (
    <fieldset className="px-4 py-3">
      <legend className="float-left font-medium">{words.theme}</legend>
      <p className="clear-both mb-3 text-sm text-muted">
        {isRed ? words.themeWhileRed : words.themeNote}
      </p>
      <div className="grid grid-cols-2 gap-2.5 @md:grid-cols-3 cramped:grid-cols-1">
        {THEMES.map((theme) => (
          <label
            key={theme}
            className="group cursor-pointer rounded-xl border-2 border-transparent bg-ink/5 p-1 hover:bg-ink/10 has-checked:border-accent has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink"
          >
            <Preview {...(!isRed && { theme, mode })} />
            <span className="flex min-h-8 items-center justify-between gap-2 px-2 text-sm font-medium">
              <input
                type="radio"
                name={words.theme}
                checked={chosen === theme}
                onChange={() => {
                  change({ theme })
                  onChoose()
                }}
                className="sr-only"
              />
              {words.themes[theme]}
              <span className="text-accent">
                {chosen === theme && <CheckIcon className="size-4" />}
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** A small window over a small sky, in the colours of a theme. */
function Preview({ theme, mode }: { theme?: Theme; mode?: 'light' | 'dark' }) {
  return (
    // Other colours would spoil what the red night theme is for.
    <span
      aria-hidden
      {...(theme && { 'data-theme': theme, 'data-mode': mode })}
      className="flex h-18 items-end justify-end overflow-hidden rounded-lg bg-linear-to-b from-night to-raised p-1.5"
    >
      <span className="flex w-3/5 flex-col gap-1.5 rounded-md border border-ink/15 bg-surface p-2">
        <span className="h-1.5 w-3/4 rounded-full bg-ink" />
        <span className="h-1.5 w-full rounded-full bg-muted" />
        <span className="h-2.5 w-1/2 rounded-full bg-accent" />
      </span>
    </span>
  )
}
