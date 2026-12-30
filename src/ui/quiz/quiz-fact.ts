import type { LandFacts } from '../../data/landmarks/facts.ts'
import type { QuizCountry, QuizKind } from '../../data/quiz/quiz.ts'
import { text } from '../../text/text.ts'
import { formatHeight, formatLarge } from '../units.ts'

const words = text.quiz.fact

/** Something short to remember a Country by, after a wrong answer. */
export function factAbout(
  { name, capitals }: QuizCountry,
  facts: LandFacts | undefined,
  kind: QuizKind,
): string | null {
  const people = facts?.population && words.people(formatLarge(facts.population.count))
  const highest =
    facts?.highest && words.highest(facts.highest.name, formatHeight(facts.highest.heightM))
  // The answer to "Capitals" says the Capital already.
  const capital =
    kind !== 'capitals' && capitals.length > 0 ? text.quiz.capitalsOf(name, capitals) : highest
  return [people, capital].filter(Boolean).join(' ') || null
}
