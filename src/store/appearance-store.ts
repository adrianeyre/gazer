import { create } from 'zustand'
import { withStorage } from './device-storage.ts'

/** The small script in `index.html` reads this too, so that the first thing drawn has the colours. */
export const APPEARANCE_KEY = 'gazer:appearance'

/** `system` is light or dark as the device is. */
export const MODES = ['system', 'light', 'dark'] as const
/** `index.css` holds the colours of each, for light and for dark. */
export const THEMES = ['midnight', 'aurora', 'nebula', 'solstice', 'mars', 'eclipse'] as const

export type Mode = (typeof MODES)[number]
export type Theme = (typeof THEMES)[number]

export interface Appearance {
  mode: Mode
  theme: Theme
  /** The red night theme, which protects eyes that are used to the dark. It goes over the others. */
  isRed: boolean
}

export const DEFAULT_APPEARANCE: Appearance = { mode: 'system', theme: 'midnight', isRed: false }

interface AppearanceStore extends Appearance {
  /** What `system` comes to at the moment. */
  isSystemLight: boolean
  change: (changes: Partial<Appearance>) => void
  reset: () => void
}

const systemLight = window.matchMedia?.('(prefers-color-scheme: light)')

/** How the controls look. This device remembers it. */
export const useAppearanceStore = create<AppearanceStore>()((set, get) => ({
  ...recallAppearance(),
  isSystemLight: systemLight?.matches ?? false,
  change: (changes) => {
    set(changes)
    const { mode, theme, isRed } = get()
    withStorage((storage) =>
      storage.setItem(APPEARANCE_KEY, JSON.stringify({ mode, theme, isRed } satisfies Appearance)),
    )
  },
  reset: () => {
    withStorage((storage) => storage.removeItem(APPEARANCE_KEY))
    set(DEFAULT_APPEARANCE)
  },
}))

/** Reads the remembered choice. Anything missing or unusable is as it was at first. */
export function recallAppearance(): Appearance {
  const text = withStorage((storage) => storage.getItem(APPEARANCE_KEY))
  let kept: unknown = null
  try {
    kept = JSON.parse(text ?? 'null')
  } catch {
    // Not something this wrote.
  }
  const choices = new Map<string, unknown>(Object.entries(kept ?? {}))
  return {
    mode: MODES.find((mode) => mode === choices.get('mode')) ?? DEFAULT_APPEARANCE.mode,
    theme: THEMES.find((theme) => theme === choices.get('theme')) ?? DEFAULT_APPEARANCE.theme,
    isRed: choices.get('isRed') === true,
  }
}

/** Whether the controls are light. The red night theme is always dark. */
export const isLight = ({ mode, isRed, isSystemLight }: AppearanceStore) =>
  !isRed && (mode === 'light' || (mode === 'system' && isSystemLight))

function apply(state: AppearanceStore) {
  const root = document.documentElement
  root.dataset.theme = state.isRed ? 'red' : state.theme
  root.dataset.mode = isLight(state) ? 'light' : 'dark'
  // What a browser may colour around the page.
  const surface = getComputedStyle(root).getPropertyValue('--color-surface').trim()
  if (surface) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', surface)
}

apply(useAppearanceStore.getState())
useAppearanceStore.subscribe(apply)
systemLight?.addEventListener?.('change', ({ matches }) =>
  useAppearanceStore.setState({ isSystemLight: matches }),
)
