import { useQuizStore } from '../../store/quiz-store.ts'
import { text } from '../../text/text.ts'
import { HudButton } from '../HudButton.tsx'
import { QuizIcon } from '../icons.tsx'

/** Opens the quiz. It is only on the Globe View. */
export function QuizButton() {
  const stage = useQuizStore((state) => state.stage)
  const open = useQuizStore((state) => state.open)
  if (stage !== 'closed') return null
  return (
    <HudButton className="min-h-11" onClick={open}>
      <QuizIcon />
      {text.quiz.title}
    </HudButton>
  )
}
