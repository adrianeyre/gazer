import { QUESTIONS_IN_ROUND, QUIZ_AREAS, QUIZ_KINDS, type QuizArea, type QuizKind } from './quiz.ts'

type ScoreKey = `${QuizKind}:${QuizArea}`
/** The best score of each kind of quiz, for each continent and the whole world. */
export type BestScores = Readonly<Partial<Record<ScoreKey, number>>>

export const scoreKey = (kind: QuizKind, area: QuizArea): ScoreKey => `${kind}:${area}`

const KEYS = QUIZ_KINDS.flatMap((kind) => QUIZ_AREAS.map((area) => scoreKey(kind, area)))

/** Reads what was kept. Anything damaged is left out, and the rest still counts. */
export function readScores(text: string | null): BestScores {
  let kept: unknown = null
  try {
    kept = JSON.parse(text ?? 'null')
  } catch {
    // Not something this wrote.
  }
  const all = new Map<string, unknown>(Object.entries(kept ?? {}))
  const scores: Partial<Record<ScoreKey, number>> = {}
  for (const key of KEYS) {
    const score = all.get(key)
    if (typeof score !== 'number' || !Number.isInteger(score)) continue
    if (score > 0 && score <= QUESTIONS_IN_ROUND) scores[key] = score
  }
  return scores
}

/** Whether a score beats the one before. None right is nothing to be proud of. */
export const isBetter = (score: number, before: number | undefined) => score > (before ?? 0)
