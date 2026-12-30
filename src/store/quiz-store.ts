import { create } from 'zustand'
import {
  makeRound,
  type Chance,
  type Question,
  type QuizArea,
  type QuizCountry,
  type QuizKind,
} from '../data/quiz/quiz.ts'
import { useCameraStore } from './camera-store.ts'
import { useLandmarkStore } from './landmark-store.ts'
import { useSelectionStore } from './selection-store.ts'
import { useBestScoreStore, type ScoreResult } from './best-score-store.ts'

export interface QuizAnswer {
  question: Question
  /** What was answered. */
  given: { id: string; label: string }
  isRight: boolean
}

export type QuizStage = 'closed' | 'choosing' | 'asking' | 'answered' | 'finished'

interface QuizStore {
  stage: QuizStage
  /** The last choices, which are offered again. */
  kind: QuizKind
  area: QuizArea
  questions: readonly Question[]
  /** One for each question answered so far. */
  answers: readonly QuizAnswer[]
  /** What was tapped that is no answer: the sea, or the name of a Territory. It asks for another try. */
  missed: { territory: string | null; count: number } | null
  /** How the finished round compares with the best before it. */
  result: ScoreResult | null
  open: () => void
  close: () => void
  choose: (choice: Partial<Record<'kind', QuizKind> & Record<'area', QuizArea>>) => void
  start: (countries: readonly QuizCountry[], chance?: Chance) => void
  answer: (given: QuizAnswer['given']) => void
  miss: (territory: string | null) => void
  next: () => void
  /** Goes back to choosing. A round that is left has no score. */
  leave: () => void
}

const NO_ROUND = { questions: [], answers: [], missed: null, result: null }

/** The quiz: what was chosen, and the round that is being played. */
export const useQuizStore = create<QuizStore>()((set, get) => ({
  stage: 'closed',
  kind: 'find',
  area: 'world',
  ...NO_ROUND,
  open: () => {
    if (get().stage !== 'closed') return
    // Both are about the globe, and a phone has no room for them together.
    useCameraStore.getState().close()
    set({ stage: 'choosing' })
  },
  close: () => set({ stage: 'closed', ...NO_ROUND }),
  choose: (choice) => set(choice),
  start: (countries, chance) => {
    const { kind, area } = get()
    // An open card could have the answer on it.
    useSelectionStore.getState().clear()
    useLandmarkStore.getState().clear()
    set({ ...NO_ROUND, stage: 'asking', questions: makeRound(kind, area, countries, chance) })
  },
  answer: (given) => {
    const { stage, answers } = get()
    const question = currentQuestion(get())
    if (stage !== 'asking' || !question) return
    const isRight = given.id === question.country.id
    set({
      stage: 'answered',
      answers: [...answers, { question, given, isRight }],
      missed: null,
    })
  },
  miss: (territory) => {
    const { stage, missed } = get()
    if (stage === 'asking') set({ missed: { territory, count: (missed?.count ?? 0) + 1 } })
  },
  next: () => {
    const { stage, questions, answers, kind, area } = get()
    if (stage !== 'answered') return
    if (answers.length < questions.length) {
      set({ stage: 'asking' })
      return
    }
    const result = useBestScoreStore.getState().offer(kind, area, scoreOf(answers))
    set({ stage: 'finished', result })
  },
  leave: () => set({ stage: 'choosing', ...NO_ROUND }),
}))

type Round = Pick<QuizStore, 'stage' | 'questions' | 'answers'>

export const scoreOf = (answers: readonly QuizAnswer[]) =>
  answers.filter(({ isRight }) => isRight).length

/** Whether a round is being played. Names on the globe are hidden, and a tap opens no card. */
export const isRoundOn = ({ stage }: Pick<QuizStore, 'stage'>) =>
  stage === 'asking' || stage === 'answered'

/** The place of the question on the screen in its round, from 0. It stays there once answered. */
export const questionIndex = ({ stage, answers }: Round) =>
  stage === 'answered' ? answers.length - 1 : answers.length

export const currentQuestion = (state: Round): Question | null =>
  (isRoundOn(state) && state.questions[questionIndex(state)]) || null

/** The Country that is lit up. "Find it" must not show it before there is an answer. */
export const litCountry = (state: Round & Pick<QuizStore, 'kind'>): string | null =>
  state.kind === 'find' && state.stage === 'asking'
    ? null
    : (currentQuestion(state)?.country.id ?? null)

useQuizStore.subscribe((state) => useLandmarkStore.getState().light(litCountry(state)))
