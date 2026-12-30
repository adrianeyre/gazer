import type { LandMap } from '../../data/landmarks/land-map.ts'
import { findLandmark } from '../../data/landmarks/landmarks.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { isRoundOn, useQuizStore } from '../../store/quiz-store.ts'
import type { OnPick, OnPoint } from '../DragArea.tsx'
import { REACH, type Point } from '../pick.ts'
import type { GlobeLook } from './globe-space.ts'
import { findLand } from './land-pick.ts'

/** What a tap says in "Find it": a Country is an answer, and anything else asks for another try. */
export type Tapped =
  | { kind: 'country'; id: string; name: string }
  /** A Territory or Antarctica, or null for the sea and for space. */
  | { kind: 'other'; name: string | null }

export function judgeTap(
  map: LandMap,
  tap: Point,
  look: GlobeLook,
  size: { width: number; height: number },
): Tapped {
  const id = findLand(map, tap, look, size, REACH)
  const land = id === null ? null : findLandmark(id)
  return land?.kind === 'country'
    ? { kind: 'country', id: land.id, name: land.name }
    : { kind: 'other', name: land?.name ?? null }
}

const sizeOf = ({ clientWidth, clientHeight }: HTMLElement) => ({
  width: clientWidth,
  height: clientHeight,
})

/**
 * Takes a tap on the globe during a round, so that it opens no card. Gives back whether it did. Enter
 * counts as a tap in the middle, which has a mark, and reaches no further than a finger.
 */
export function tapInQuiz(...[area, tap]: Parameters<OnPick>): boolean {
  const quiz = useQuizStore.getState()
  if (!isRoundOn(quiz)) return false
  const { map } = useLandmarkStore.getState()
  if (quiz.kind !== 'find' || quiz.stage !== 'asking' || !map) return true
  const tapped = judgeTap(map, tap, useGlobeStore.getState().look, sizeOf(area))
  if (tapped.kind === 'country') quiz.answer({ id: tapped.id, label: tapped.name })
  else quiz.miss(tapped.name)
  return true
}

/** Lights up what a tap would answer with, during a round. Gives back whether there is one. */
export function pointInQuiz(...[area, at]: Parameters<OnPoint>): boolean {
  const quiz = useQuizStore.getState()
  if (!isRoundOn(quiz)) return false
  const { map, point } = useLandmarkStore.getState()
  const isAnswer = quiz.kind === 'find' && quiz.stage === 'asking'
  const { look } = useGlobeStore.getState()
  point(at && map && isAnswer ? findLand(map, at, look, sizeOf(area), REACH) : null)
  return true
}
