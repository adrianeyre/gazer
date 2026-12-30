import { create } from 'zustand'
import type { LandFacts } from '../data/landmarks/facts.ts'
import type { LandmarkId } from '../data/landmarks/landmarks.ts'
import { loadLandFacts } from '../data/landmarks/load-facts.ts'
import type { QuizCountry } from '../data/quiz/quiz.ts'
import { makeQuizCountries } from '../data/quiz/quiz-countries.ts'
import { useLandmarkStore } from './landmark-store.ts'

interface QuizCountryStore {
  countries: readonly QuizCountry[] | null
  facts: Readonly<Record<LandmarkId, LandFacts>>
  hasFailed: boolean
  /** Gets them, unless they are here already. The globe uses the same files, which download once. */
  load: () => Promise<void>
}

/** The Countries that the quiz can ask about, once they have been loaded. */
export const useQuizCountryStore = create<QuizCountryStore>()((set, get) => ({
  countries: null,
  facts: {},
  hasFailed: false,
  load: async () => {
    if (get().countries) return
    set({ hasFailed: false })
    try {
      const [facts] = await Promise.all([loadLandFacts(), useLandmarkStore.getState().load()])
      const { map } = useLandmarkStore.getState()
      // The globe needs the shapes too, to light them up and to say what was tapped.
      if (!map) throw new Error('No shapes')
      set({ countries: makeQuizCountries(facts, map), facts: facts.lands })
    } catch {
      set({ hasFailed: true })
    }
  },
}))
