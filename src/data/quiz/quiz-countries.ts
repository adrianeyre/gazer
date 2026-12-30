import type { Capital, LandmarkFacts } from '../landmarks/facts.ts'
import type { LandMap } from '../landmarks/land-map.ts'
import { COUNTRIES, findLandmark } from '../landmarks/landmarks.ts'
import { QUIZ_CONTINENTS, type QuizCountry } from './quiz.ts'

/** Each question needs one answer that is right, and Gazer takes no side (ADR-0009). */
const isDisputed = ({ role }: Capital) => role === 'unsettled' || role === 'claimed'

/** What the quiz needs of every Country, from the list, the facts and the shapes. */
export function makeQuizCountries(
  { lands }: Pick<LandmarkFacts, 'lands'>,
  { shapes }: Pick<LandMap, 'shapes'>,
): QuizCountry[] {
  return COUNTRIES.flatMap(({ id, name, continent }) => {
    const facts = lands[id]
    const shape = shapes.get(id)
    const inQuiz = QUIZ_CONTINENTS.find((one) => one === continent)
    if (!facts || !shape || !inQuiz) return []
    const capitals = facts.capitals ?? []
    return {
      id,
      name,
      continent: inQuiz,
      capitals: capitals.some(isDisputed) ? [] : capitals.map((capital) => capital.name),
      neighbours: facts.neighbours.map((other) => findLandmark(other)?.name ?? other),
      areaKm2: facts.areaKm2,
      ...shape.label,
    }
  })
}
