import { useSettingsStore, type LabelDensity } from '../store/settings-store.ts'

export interface Density {
  /** The most aircraft with a label, and how near they must be. */
  aircraft: number
  aircraftWithinKm: number
  /** The most satellites with a label. */
  satellites: number
  /** Whether bright satellites have one too, and not only space stations. */
  areBrightLabelled: boolean
  /** The most Landmarks with a name on the globe. */
  lands: number
  /** The most Cities with a name there. The others have only a mark. */
  cities: number
  /** How much fainter the stars with a name may be than usual, in magnitudes. */
  fainterStars: number
  /** The faintest that a constellation may be and have a name. */
  faintestConstellation: number
}

/** What each choice in the settings means. */
export const DENSITIES: Record<LabelDensity, Density> = {
  few: {
    aircraft: 4,
    aircraftWithinKm: 15,
    satellites: 2,
    areBrightLabelled: false,
    lands: 15,
    cities: 15,
    fainterStars: -1.5,
    faintestConstellation: 3,
  },
  normal: {
    aircraft: 12,
    aircraftWithinKm: 30,
    satellites: 6,
    areBrightLabelled: false,
    lands: 45,
    cities: 45,
    fainterStars: 0,
    faintestConstellation: Infinity,
  },
  many: {
    aircraft: 24,
    aircraftWithinKm: 60,
    satellites: 20,
    areBrightLabelled: true,
    lands: 90,
    cities: 90,
    fainterStars: 1.5,
    faintestConstellation: Infinity,
  },
}

export const labelDensity = (): Density => DENSITIES[useSettingsStore.getState().labelDensity]
