import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  QUIZ_AREAS,
  QUIZ_KINDS,
  safeNeighbours,
  startOver,
  type QuizCountry,
} from '../../data/quiz/quiz.ts'
import { isBetter, scoreKey } from '../../data/quiz/best-scores.ts'
import { useBestScoreStore } from '../../store/best-score-store.ts'
import {
  currentQuestion,
  isRoundOn,
  questionIndex,
  scoreOf,
  useQuizStore,
  type QuizAnswer,
} from '../../store/quiz-store.ts'
import { useCameraStore } from '../../store/camera-store.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { text } from '../../text/text.ts'
import { Button } from '../Button.tsx'
import { IconButton } from '../IconButton.tsx'
import { CheckIcon, CloseIcon, QuizIcon } from '../icons.tsx'
import { WINDOW } from '../readable.ts'
import { useWindowFrame } from '../window/useWindowFrame.ts'
import { ArrangeButton, ArrangeRow, ResizeHandles } from '../window/WindowControls.tsx'
import { useQuizCountryStore } from '../../store/quiz-country-store.ts'
import { factAbout } from './quiz-fact.ts'

const words = text.quiz

const focusGlobe = () =>
  document.querySelector<HTMLElement>('[role="application"]')?.focus({ preventScroll: true })

/** The quiz, where a card would be: beside the globe, or along the bottom of a phone. */
export default function QuizWindow() {
  const titleId = useId()
  const arrangeId = useId()
  const element = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const [isArranging, setIsArranging] = useState(false)
  const frame = useWindowFrame('quiz', element)
  const state = useQuizStore()
  const { stage, kind, area, questions, answers, close, leave } = state
  const hasObject = useSelectionStore(({ selected }) => selected !== null)
  const hasLandmark = useLandmarkStore(({ picked }) => picked !== null)
  const hasCard = hasObject || hasLandmark
  const hasCamera = useCameraStore(({ open }) => open !== null)
  const isOn = isRoundOn(state)
  const index = questionIndex(state)

  useGiveFocusBack(element)
  useStartOver()
  // Each stage has other things in it, so the focus starts again from the title. "Find it" is answered
  // on the globe, and an answer leads on to the next question.
  useEffect(() => {
    if (stage !== 'answered' && body.current) body.current.scrollTop = 0
    if (stage === 'asking' && kind === 'find') focusGlobe()
    else if (stage !== 'answered') heading.current?.focus({ preventScroll: true })
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the next question is why, though it is not used
  }, [stage, index, kind])

  return (
    <section
      ref={element}
      data-quiz
      aria-labelledby={titleId}
      style={frame.style}
      className={`pointer-events-auto flex max-h-[42dvh] w-full flex-col overflow-hidden rounded-t-2xl sm:absolute sm:right-0 sm:bottom-0 sm:max-h-[72dvh] sm:w-80 sm:rounded-2xl lg:w-96 kid:max-h-[48dvh] kid:sm:max-h-[72dvh] ${WINDOW} ${
        // They share a place, and so does a camera on a phone. The quiz is there again once that is closed.
        hasCard ? 'hidden' : hasCamera ? 'max-sm:hidden' : ''
      }`}
    >
      <div
        {...frame.bar}
        className={`shrink-0 px-4 py-2 ${frame.canMove ? 'cursor-grab touch-none select-none active:cursor-grabbing' : ''}`}
      >
        <div className="flex items-center gap-2">
          <QuizIcon className="shrink-0 cramped:hidden" />
          <div className="mr-auto min-w-0">
            <h2
              ref={heading}
              id={titleId}
              tabIndex={-1}
              className="text-lg leading-snug font-semibold wrap-break-word focus:outline-none"
            >
              {isOn ? words.kinds[kind].name : words.title}
            </h2>
            {isOn && (
              <p className="text-sm text-muted tabular-nums">
                {words.progress(index + 1, questions.length)}
                {' · '}
                {words.scoreSoFar(scoreOf(answers))}
              </p>
            )}
            {stage === 'finished' && (
              <p className="text-sm text-muted">
                {words.about(words.kinds[kind].name, words.areas[area])}
              </p>
            )}
          </div>
          <ArrangeButton
            frame={frame}
            isOpen={isArranging}
            controls={arrangeId}
            onToggle={() => setIsArranging(!isArranging)}
          />
          <IconButton name={isOn ? words.closeRound : words.close} onClick={close}>
            <CloseIcon />
          </IconButton>
        </div>
        {isArranging && frame.canMove && <ArrangeRow id={arrangeId} frame={frame} />}
      </div>
      <div
        ref={body}
        className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto border-t border-ink/10 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-base"
      >
        {stage === 'choosing' && <Choosing />}
        {isOn && <Asking key={index} />}
        {stage === 'finished' && <Finished />}
        {(isOn || stage === 'finished') && (
          <button type="button" onClick={leave} className={LINK}>
            {isOn ? words.leave : words.chooseAnother}
          </button>
        )}
      </div>
      <ResizeHandles frame={frame} />
    </section>
  )
}

const LINK =
  'min-h-11 cursor-pointer self-start rounded underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink kid:text-lg'

/** Puts the focus back where it was once the quiz has closed. */
function useGiveFocusBack(element: { current: HTMLElement | null }) {
  useEffect(() => {
    const before = document.activeElement
    const quiz = element.current
    return () => {
      const { activeElement } = document
      if (activeElement !== document.body && !quiz?.contains(activeElement)) return
      if (before instanceof HTMLElement && before !== document.body && before.isConnected) {
        before.focus()
      } else focusGlobe()
    }
  }, [element])
}

/** How high to look from as "Find it" starts: all of the Earth, or only a continent. */
const START_FROM = { world: 2.4, continent: 1.5 }

/** Turns the globe away as each question of "Find it" starts, so that it says nothing of the answer. */
function useStartOver() {
  const question = useQuizStore((state) =>
    state.kind === 'find' && state.stage === 'asking' ? currentQuestion(state) : null,
  )
  useEffect(() => {
    if (!question) return
    const { area } = useQuizStore.getState()
    const { countries } = useQuizCountryStore.getState()
    useGlobeStore.getState().turnTo({
      ...startOver(question.country, area, countries ?? []),
      altitude: START_FROM[area === 'world' ? 'world' : 'continent'],
      isExact: true,
    })
  }, [question])
}

/** The kind of quiz, and the continent or the whole world. */
function Choosing() {
  const { kind, area, choose, start } = useQuizStore()
  const { scores, clear } = useBestScoreStore()
  const { countries, hasFailed, load } = useQuizCountryStore()
  const isKidMode = useSettingsStore((state) => state.kidMode)
  const [message, setMessage] = useState('')
  useEffect(() => void load(), [load])
  const hasScores = Object.keys(scores).length > 0

  const best = (score: number | undefined) => (score === undefined ? null : words.best(score))

  return (
    <>
      <Choices legend={words.whichKind}>
        {QUIZ_KINDS.map((one) => (
          <Choice
            key={one}
            group="quiz-kind"
            isChosen={one === kind}
            onChoose={() => choose({ kind: one })}
            note={words.kinds[one][isKidMode ? 'kid' : 'what']}
            aside={best(scores[scoreKey(one, area)])}
          >
            {words.kinds[one].name}
          </Choice>
        ))}
      </Choices>
      <Choices legend={words.whichArea}>
        {QUIZ_AREAS.map((one) => (
          <Choice
            key={one}
            group="quiz-area"
            isChosen={one === area}
            onChoose={() => choose({ area: one })}
            aside={best(scores[scoreKey(kind, one)])}
          >
            {words.areas[one]}
          </Choice>
        ))}
      </Choices>
      <output className={message ? 'text-sm' : 'sr-only'}>{message}</output>
      {hasFailed && <p role="alert">{words.failed}</p>}
      <div className="flex flex-wrap items-center gap-3">
        {hasFailed ? (
          <Button onClick={() => void load()}>{words.tryAgain}</Button>
        ) : (
          <Button disabled={!countries} onClick={() => countries && start(countries)}>
            {countries ? words.start : words.loading}
          </Button>
        )}
        {hasScores && (
          <Button
            look="other"
            onClick={(event) => {
              // This button is about to go.
              event.currentTarget.closest('section')?.querySelector<HTMLElement>('h2')?.focus()
              setMessage(clear() ? words.cleared : words.clearFailed)
            }}
          >
            {words.clear}
          </Button>
        )}
      </div>
    </>
  )
}

const Choices = ({ legend, children }: { legend: string; children: ReactNode }) => (
  <fieldset className="min-w-0">
    <legend className="mb-1 text-sm font-semibold text-muted">{legend}</legend>
    <div className="divide-y divide-ink/10 rounded-xl bg-raised">{children}</div>
  </fieldset>
)

function Choice({
  group,
  isChosen,
  onChoose,
  note,
  aside,
  children,
}: {
  group: string
  isChosen: boolean
  onChoose: () => void
  note?: string
  aside: string | null
  children: ReactNode
}) {
  const nameId = useId()
  const noteId = useId()
  const asideId = useId()
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2 hover:bg-ink/10 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-ink kid:min-h-14 kid:text-lg">
      <input
        type="radio"
        name={group}
        checked={isChosen}
        onChange={onChoose}
        // The rest of the row is not a part of its name.
        aria-labelledby={nameId}
        aria-describedby={`${noteId} ${asideId}`}
        className="size-5 shrink-0 accent-accent"
      />
      <span className="min-w-0">
        <span id={nameId} className="font-medium">
          {children}
        </span>
        {note && (
          <span id={noteId} className="block text-sm text-muted">
            {note}
          </span>
        )}
      </span>
      <span id={asideId} className="ml-auto shrink-0 text-sm tabular-nums">
        {aside}
      </span>
    </label>
  )
}

/** A question, and once it is answered, whether that was right. */
function Asking() {
  const state = useQuizStore()
  const { kind, stage, answers, questions, answer, next, missed } = state
  const facts = useQuizCountryStore((store) => store.facts)
  const nextButton = useRef<HTMLButtonElement>(null)
  const resultId = useId()
  const question = currentQuestion(state)
  const isAnswered = stage === 'answered'
  useEffect(() => {
    // It can be below what fits on a phone, and this brings it into view.
    if (isAnswered) nextButton.current?.focus()
  }, [isAnswered])
  if (!question) return null
  const { country, options } = question
  const given = isAnswered ? answers.at(-1) : undefined

  return (
    <>
      <p className="text-lg font-semibold kid:text-xl">{words.ask[kind](country.name)}</p>
      {kind === 'name' && !isAnswered && <p className="text-sm">{describeWithoutName(country)}</p>}
      {kind === 'find' && !isAnswered && <p className="text-sm text-muted">{words.howToFind}</p>}
      {options.length > 0 && (
        <ul className="grid gap-2">
          {options.map((option) => {
            const isRight = isAnswered && option.id === country.id
            const isWrong = isAnswered && !isRight && option.id === given?.given.id
            return (
              <li key={option.id}>
                <button
                  type="button"
                  // Unlike `disabled`, this can still be read with the Tab key.
                  aria-disabled={isAnswered}
                  onClick={() => answer(option)}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 py-2 text-left font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink kid:min-h-14 kid:text-lg ${
                    isRight
                      ? 'border-2 border-ink bg-ink/10'
                      : isWrong
                        ? 'border-2 border-dashed border-ink'
                        : 'border-ink/25'
                  } ${isAnswered ? 'cursor-default' : 'cursor-pointer hover:bg-ink/10'}`}
                >
                  <span className="mr-auto min-w-0 wrap-break-word">{option.label}</span>
                  {isRight && <Mark picture={CheckIcon} says={words.rightAnswer} />}
                  {isWrong && <Mark picture={CloseIcon} says={words.yourAnswer} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {/* It is there from the start, so that a screen reader says what comes into it. */}
      <output id={resultId} className="block empty:hidden">
        {given && <Verdict given={given} fact={factAbout(country, facts[country.id], kind)} />}
        {!given && missed && (
          // A new one each time, or the same words twice would be said once.
          <p key={missed.count}>
            {missed.territory ? words.isTerritory(missed.territory) : words.isSea}
          </p>
        )}
      </output>
      {isAnswered && (
        <Button ref={nextButton} aria-describedby={resultId} onClick={next}>
          {answers.length < questions.length ? words.next : words.seeScore}
        </Button>
      )}
    </>
  )
}

const Mark = ({ picture: Picture, says }: { picture: typeof CheckIcon; says: string }) => (
  <span className="flex shrink-0 items-center gap-1 text-sm">
    <Picture />
    {says}
  </span>
)

function Verdict({ given, fact }: { given: QuizAnswer; fact: string | null }) {
  const { kind } = useQuizStore()
  const { question, isRight } = given
  const { country } = question
  const right =
    kind === 'capitals' ? words.capitalsOf(country.name, country.capitals) : country.name
  return (
    <div className="flex flex-col gap-1">
      <p className="flex items-center gap-2 font-semibold">
        {isRight ? <CheckIcon /> : <CloseIcon />}
        {isRight ? words.right : words.wrong[kind](given.given.label, right)}
      </p>
      {/* A Country with several Capitals is worth explaining, however it was answered. */}
      {isRight && kind === 'capitals' && country.capitals.length > 1 && <p>{right}</p>}
      {!isRight && fact && <p>{fact}</p>}
    </div>
  )
}

/** For whoever cannot see what is lit up. It never says the name, or one much like it. */
export function describeWithoutName(country: QuizCountry): string {
  const { continent, neighbours, areaKm2 } = country
  const safe = safeNeighbours(country)
  const bordering =
    safe.length > 0
      ? words.clue.borders(safe, neighbours.length - safe.length)
      : neighbours.length > 0
        ? words.clue.secretBorders
        : words.clue.noBorders
  return `${words.clue.where(words.areas[continent], areaKm2)} ${bordering}`
}

/** The score, and what there is to learn. */
function Finished() {
  const { answers, kind, area, result, start } = useQuizStore()
  const best = useBestScoreStore(({ scores }) => scores[scoreKey(kind, area)])
  const countries = useQuizCountryStore((store) => store.countries)
  const pick = useLandmarkStore((store) => store.pick)
  const score = scoreOf(answers)
  const missed = answers.filter(({ isRight }) => !isRight)

  return (
    <>
      <output className="text-xl font-semibold kid:text-2xl">
        {words.score(score, answers.length)}
      </output>
      {result === 'best' && <p className="font-semibold">{words.newBest}</p>}
      {result === 'lost' && <p>{words.notKept}</p>}
      {result === 'usual' && best !== undefined && !isBetter(score, best) && (
        <p className="text-muted">{words.bestSoFar(best)}</p>
      )}
      <Button disabled={!countries} onClick={() => countries && start(countries)}>
        {words.playAgain}
      </Button>
      {missed.length === 0 ? (
        <p>{words.allRight}</p>
      ) : (
        <section className="flex flex-col gap-1">
          <h3 className="font-semibold">{words.missed}</h3>
          <ul>
            {missed.map(({ question: { country } }) => (
              <li key={country.id}>
                <button type="button" onClick={() => pick(country.id)} className={LINK}>
                  {country.name}
                </button>
                {kind === 'capitals' && (
                  <span className="text-muted"> {words.join(country.capitals)}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
