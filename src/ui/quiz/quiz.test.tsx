import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { SOME_COUNTRIES } from '../../data/quiz/countries.fixture.ts'
import type { QuizArea, QuizKind } from '../../data/quiz/quiz.ts'
import { useBestScoreStore } from '../../store/best-score-store.ts'
import { useCameraStore } from '../../store/camera-store.ts'
import { useQuizCountryStore } from '../../store/quiz-country-store.ts'
import { currentQuestion, isRoundOn, litCountry, useQuizStore } from '../../store/quiz-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { useSpottedStore } from '../../store/spotted-store.ts'
import { QuizButton } from './QuizButton.tsx'
import QuizWindow from './QuizWindow.tsx'

beforeEach(() => {
  useQuizCountryStore.setState({ countries: SOME_COUNTRIES, hasFailed: false })
  act(() => useQuizStore.setState(useQuizStore.getInitialState()))
  useBestScoreStore.getState().clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  act(() => {
    useQuizStore.getState().close()
    useSettingsStore.getState().reset()
  })
})

const state = () => useQuizStore.getState()
const button = (name: string | RegExp) => screen.getByRole('button', { name })

function Page() {
  const isOpen = useQuizStore(({ stage }) => stage !== 'closed')
  return (
    <>
      <div role="application" aria-label="Globe" tabIndex={-1} />
      <QuizButton />
      {isOpen && <QuizWindow />}
    </>
  )
}
const show = () => void render(<Page />)

async function start(kind: QuizKind, area: QuizArea = 'south-america') {
  const user = userEvent.setup()
  show()
  await user.click(button('Quiz'))
  act(() => state().choose({ kind, area }))
  await user.click(button('Start'))
  return user
}

function asked() {
  const question = currentQuestion(state())
  if (!question) throw new Error('No question')
  const right = question.options.find(({ id }) => id === question.country.id)
  const wrong = question.options.find(({ id }) => id !== question.country.id)
  return { ...question, right: right?.label ?? '', wrong: wrong?.label ?? '' }
}

async function findProblems(): Promise<string[]> {
  const { violations } = await axe.run(document.body, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  })
  return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html}`))
}

test('it offers three kinds and every continent but Antarctica, and says which needs sight', async () => {
  show()
  await userEvent.click(button('Quiz'))
  const [kinds, areas] = screen.getAllByRole('group')
  if (!kinds || !areas) throw new Error('No choices')
  expect(within(kinds).getAllByRole('radio')).toHaveLength(3)
  expect(within(kinds).getByRole('radio', { name: 'Find it' })).toHaveAccessibleDescription(
    /You need to be able to see the globe/,
  )
  const names = within(areas)
    .getAllByRole('radio')
    .map((radio) => radio.closest('label')?.textContent)
  expect(names).toEqual([
    'The whole world',
    'Africa',
    'Asia',
    'Europe',
    'North America',
    'Oceania',
    'South America',
  ])
  expect(await findProblems()).toEqual([])
})

test('a whole round, with one wrong answer, a score, a best score and another round', async () => {
  const spotted = useSpottedStore.getState()
  const user = await start('name')
  const { right, wrong, country } = asked()
  expect(screen.getByText(/Question 1 of 10/)).toBeVisible()
  expect(await findProblems()).toEqual([])
  await user.click(button(wrong))
  expect(await findProblems()).toEqual([])
  expect(screen.getByRole('status')).toHaveTextContent(`Not quite. It’s ${country.name}.`)
  expect(button(new RegExp(`^${wrong}.*Your answer`))).toBeVisible()
  expect(button(new RegExp(`^${right}.*Right answer`))).toBeVisible()
  // A second try changes nothing, and nothing goes on by itself.
  await user.click(button(new RegExp(`^${right}`)))
  expect(state().answers).toHaveLength(1)
  await user.click(button('Next question'))
  for (let question = 2; question <= 10; question += 1) {
    expect(screen.getByText(new RegExp(`Question ${question} of 10`))).toBeVisible()
    await user.click(button(asked().right))
    expect(screen.getByRole('status')).toHaveTextContent('Right!')
    await user.click(button(/^Next question|^See your score/))
  }
  expect(screen.getByText('You got 9 of 10 right')).toBeVisible()
  expect(screen.getByText('That’s a new best score!')).toBeVisible()
  expect(button(country.name)).toBeVisible()
  expect(await findProblems()).toEqual([])
  // It is not a Sky Object, so it is not in the log, and there are no Badges for it.
  expect(useSpottedStore.getState()).toEqual(spotted)

  await user.click(button('Play again'))
  expect(screen.getByText(/Question 1 of 10/)).toBeVisible()
  await user.click(button('Leave this round'))
  expect(screen.getAllByText('Best: 9 of 10').length).toBeGreaterThan(0)
})

test('a round can be left at any time, and does not count', async () => {
  const user = await start('capitals')
  await user.click(button(asked().right))
  expect(isRoundOn(state())).toBe(true)
  await user.click(button('Leave this round'))
  expect(isRoundOn(state())).toBe(false)
  expect(button('Start')).toBeVisible()
  expect(useBestScoreStore.getState().scores).toEqual({})

  await user.click(button('Start'))
  await user.click(button('Leave this round and close the quiz'))
  expect(screen.queryByRole('heading')).toBeNull()
  expect(isRoundOn(state())).toBe(false)
  expect(button('Quiz')).toBeVisible()
})

test.each(['name', 'capitals'] as const)('%s works with a keyboard only', async (kind) => {
  const user = userEvent.setup()
  show()
  button('Quiz').focus()
  await user.keyboard('{Enter}')
  expect(screen.getByRole('heading', { name: 'Quiz' })).toHaveFocus()
  act(() => state().choose({ kind, area: 'south-america' }))
  button('Start').focus()
  await user.keyboard('{Enter}')
  for (let question = 0; question < 10; question += 1) {
    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus()
    const { right } = asked()
    for (let press = 0; press < 12 && document.activeElement !== button(right); press += 1) {
      await user.tab()
    }
    expect(button(right)).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(button(/^Next question|^See your score/)).toHaveFocus()
    await user.keyboard('{Enter}')
  }
  expect(screen.getByText('You got 10 of 10 right')).toBeVisible()
  expect(screen.getByText('You didn’t miss any.')).toBeVisible()
})

test('“Name it” describes the Country without its name', async () => {
  await start('name', 'asia')
  // There are only the two Koreas here.
  const { country } = asked()
  const clue = screen.getByText(/^It’s a .* country in Asia\./)
  expect(clue).toBeVisible()
  expect(clue).not.toHaveTextContent('Korea')
  expect(clue).toHaveTextContent('a name like its own')
  expect(litCountry(state())).toBe(country.id)
})

test('any Capital is right, and the others are explained', async () => {
  const user = await start('capitals')
  const bolivia = SOME_COUNTRIES.find(({ id }) => id === 'bolivia')
  if (!bolivia) throw new Error('No Bolivia')
  act(() =>
    useQuizStore.setState({
      questions: [
        {
          country: bolivia,
          options: [
            { id: 'bolivia', label: 'La Paz' },
            { id: 'peru', label: 'Lima' },
          ],
        },
      ],
    }),
  )
  await user.click(button('La Paz'))
  expect(screen.getByRole('status')).toHaveTextContent(
    'Right!The capitals of Bolivia are Sucre and La Paz.',
  )
})

describe('Find it', () => {
  test('starts on the globe, without lighting up the answer', async () => {
    const user = await start('find')
    const { country } = asked()
    expect(screen.getByRole('application')).toHaveFocus()
    expect(screen.getByText(`Where is ${country.name}?`)).toBeVisible()
    expect(litCountry(state())).toBeNull()

    act(() => state().miss(null))
    expect(screen.getByRole('status')).toHaveTextContent('No country there. Have another try.')
    act(() => state().miss('Greenland'))
    expect(screen.getByRole('status')).toHaveTextContent(/^That is Greenland, .*another try\.$/)
    expect(state().answers).toHaveLength(0)

    act(() => state().answer({ id: 'kenya', label: 'Kenya' }))
    expect(screen.getByRole('status')).toHaveTextContent(
      `Not quite. That is Kenya. Here is ${country.name}.`,
    )
    expect(litCountry(state())).toBe(country.id)
    await user.click(button('Next question'))
    expect(screen.getByRole('application')).toHaveFocus()
    expect(litCountry(state())).toBeNull()
  })
})

test('a browser that cannot keep scores says so, and never that it did', async () => {
  const user = await start('name')
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Full', 'QuotaExceededError')
  })
  for (let question = 0; question < 10; question += 1) {
    await user.click(button(asked().right))
    await user.click(button(/^Next question|^See your score/))
  }
  expect(screen.getByText('You got 10 of 10 right')).toBeVisible()
  expect(screen.getByText(/this browser can’t keep scores/)).toBeVisible()
  expect(screen.queryByText(/new best score/)).toBeNull()
})

test('best scores can be cleared', async () => {
  useBestScoreStore.getState().offer('find', 'world', 7)
  const user = userEvent.setup()
  show()
  await user.click(button('Quiz'))
  expect(screen.getAllByText('Best: 7 of 10')).toHaveLength(2)
  await user.click(button('Clear best scores'))
  expect(screen.queryByText(/^Best:/)).toBeNull()
  expect(screen.getByRole('status')).toHaveTextContent('Your best scores are gone.')
})

test('without the Countries, it says so and can try again', async () => {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')))
  useQuizCountryStore.setState({ countries: null })
  show()
  await userEvent.click(button('Quiz'))
  expect(await screen.findByRole('alert')).toHaveTextContent('The countries couldn’t be loaded.')
  expect(button('Try again')).toBeVisible()
})

test('Kid mode uses shorter words', async () => {
  useSettingsStore.getState().change({ kidMode: true })
  show()
  await userEvent.click(button('Quiz'))
  expect(screen.getByText('A country lights up. What is it called?')).toBeVisible()
})

test('opening it closes a camera, and opening a camera does not end the round', async () => {
  useCameraStore.getState().show('iss')
  await start('name')
  expect(useCameraStore.getState().open).toBeNull()
  act(() => useCameraStore.getState().show('iss'))
  expect(isRoundOn(state())).toBe(true)
  act(() => useCameraStore.getState().close())
})
