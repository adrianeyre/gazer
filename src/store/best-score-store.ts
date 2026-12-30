import { create } from 'zustand'
import { isBetter, readScores, scoreKey, type BestScores } from '../data/quiz/best-scores.ts'
import type { QuizArea, QuizKind } from '../data/quiz/quiz.ts'
import { withStorage } from './device-storage.ts'

const STORAGE_KEY = 'gazer:quiz'

/** `best` was kept, and `lost` would have been, but the browser cannot keep it. */
export type ScoreResult = 'best' | 'lost' | 'usual'

interface BestScoreStore {
  scores: BestScores
  /** Keeps the score of a finished round, if it is the best so far. */
  offer: (kind: QuizKind, area: QuizArea, score: number) => ScoreResult
  /** Gives back whether they are gone. */
  clear: () => boolean
}

/** The best scores of the quiz. They stay on this device. */
export const useBestScoreStore = create<BestScoreStore>()((set) => ({
  scores: recallScores(),
  offer: (kind, area, score) => {
    // Another tab may have beaten it since.
    const before = recallScores()
    const key = scoreKey(kind, area)
    if (!isBetter(score, before[key])) {
      set({ scores: before })
      return 'usual'
    }
    const scores = { ...before, [key]: score }
    // Saves first, so that nothing shows that will be gone the next time.
    const isSaved = withStorage((storage) => {
      storage.setItem(STORAGE_KEY, JSON.stringify(scores))
      return true
    })
    if (!isSaved) return 'lost'
    set({ scores })
    return 'best'
  },
  clear: () => {
    const isCleared = withStorage((storage) => {
      storage.removeItem(STORAGE_KEY)
      return true
    })
    if (isCleared) set({ scores: {} })
    return isCleared === true
  },
}))

export function recallScores(): BestScores {
  return readScores(withStorage((storage) => storage.getItem(STORAGE_KEY)))
}
