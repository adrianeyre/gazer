import { create } from 'zustand'
import { withStorage } from './device-storage.ts'

const STORAGE_KEY = 'gazer:settings'

const CHOICES = {
  units: ['metric', 'imperial'],
  labelDensity: ['few', 'normal', 'many'],
  kidMode: [false, true],
  /** Off, it does as the device says. */
  reducedMotion: [false, true],
  /** Draws less, and less often, to save the battery. */
  performanceMode: [false, true],
} as const

export type Units = (typeof CHOICES.units)[number]
export type LabelDensity = (typeof CHOICES.labelDensity)[number]

export interface Settings {
  units: Units
  labelDensity: LabelDensity
  kidMode: boolean
  reducedMotion: boolean
  performanceMode: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  units: 'metric',
  labelDensity: 'normal',
  kidMode: false,
  reducedMotion: false,
  performanceMode: false,
}

interface SettingsStore extends Settings {
  change: (changes: Partial<Settings>) => void
  reset: () => void
}

/** What someone has chosen in the settings. This device remembers it. The theme has its own store. */
export const useSettingsStore = create<SettingsStore>()((set, get) => ({
  ...recallSettings(),
  change: (changes) => {
    set(changes)
    const { units, labelDensity, kidMode, reducedMotion, performanceMode } = get()
    const chosen: Settings = { units, labelDensity, kidMode, reducedMotion, performanceMode }
    withStorage((storage) => storage.setItem(STORAGE_KEY, JSON.stringify(chosen)))
  },
  reset: () => {
    withStorage((storage) => storage.removeItem(STORAGE_KEY))
    set(DEFAULT_SETTINGS)
  },
}))

/** Reads the remembered choices. Anything missing or unusable is as it was at first. */
export function recallSettings(): Settings {
  const text = withStorage((storage) => storage.getItem(STORAGE_KEY))
  let kept: unknown = null
  try {
    kept = JSON.parse(text ?? 'null')
  } catch {
    // Not something this wrote.
  }
  const choices = new Map<string, unknown>(Object.entries(kept ?? {}))
  const read = <T>(key: keyof Settings, allowed: readonly T[], otherwise: T): T =>
    allowed.find((one) => one === choices.get(key)) ?? otherwise
  return {
    units: read('units', CHOICES.units, DEFAULT_SETTINGS.units),
    labelDensity: read('labelDensity', CHOICES.labelDensity, DEFAULT_SETTINGS.labelDensity),
    kidMode: read('kidMode', CHOICES.kidMode, DEFAULT_SETTINGS.kidMode),
    reducedMotion: read('reducedMotion', CHOICES.reducedMotion, DEFAULT_SETTINGS.reducedMotion),
    performanceMode: read(
      'performanceMode',
      CHOICES.performanceMode,
      DEFAULT_SETTINGS.performanceMode,
    ),
  }
}

export const isKidMode = () => useSettingsStore.getState().kidMode

/** Whether things should appear at once and not fly or turn. */
export const prefersReducedMotion = () =>
  useSettingsStore.getState().reducedMotion ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
