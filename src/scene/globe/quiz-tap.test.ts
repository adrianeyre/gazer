import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { landAt } from '../../data/landmarks/land-map.ts'
import { COUNTRIES } from '../../data/landmarks/landmarks.ts'
import { readLandMap } from '../../data/landmarks/shapes.fixture.ts'
import { SOME_COUNTRIES } from '../../data/quiz/countries.fixture.ts'
import { LOWEST_ALTITUDE, START_ALTITUDE, useGlobeStore } from '../../store/globe-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useQuizStore } from '../../store/quiz-store.ts'
import { judgeTap, pointInQuiz, tapInQuiz } from './quiz-tap.ts'

const map = readLandMap()
const PHONE = { width: 390, height: 700 }
const quiz = () => useQuizStore.getState()
const over = (latitude: number, longitude: number, altitude = 1) =>
  useGlobeStore.getState().lookAt({ latitude, longitude, altitude })
const MIDDLE = { x: PHONE.width / 2, y: PHONE.height / 2 }

const judgeAt = (latitude: number, longitude: number, altitude: number, tap = MIDDLE) => {
  const tapped = judgeTap(map, tap, { latitude, longitude, altitude }, PHONE)
  return tapped.kind === 'country' ? tapped.id : tapped.name
}

describe('what a tap means', () => {
  test.each([
    ['Lesotho, inside South Africa', -29.6, 28.2, 0.5, 'LS'],
    ['South Africa beside it', -28.5, 24, 0.5, 'ZA'],
    ['Vatican City, inside Italy', 41.9, 12.45, LOWEST_ALTITUDE, 'VA'],
    ['San Marino, inside Italy', 43.94, 12.46, LOWEST_ALTITUDE, 'SM'],
    ['Italy between them', 42.9, 12.8, LOWEST_ALTITUDE, 'IT'],
    ['Monaco, beside France', 43.74, 7.42, LOWEST_ALTITUDE, 'MC'],
    ['a Country and not its continent, from far out', 0.5, 37.9, START_ALTITUDE, 'KE'],
    ['a tiny island from far out', -0.5, 166.9, START_ALTITUDE, 'NR'],
    ['near a tiny island', 1, 166.9, 1, 'NR'],
    ['a Territory', 72, -40, 1, 'Greenland'],
    ['a continent without Countries', -80, 60, 1, 'Antarctica'],
    ['the open sea', 35, -40, 1, null],
  ])('%s', (_, latitude, longitude, altitude, expected) => {
    expect(judgeAt(latitude, longitude, altitude)).toBe(expected)
  })

  test('space is not a Country', () => {
    expect(judgeAt(0, 20, 5, { x: 2, y: 2 })).toBeNull()
  })

  test.each(COUNTRIES)('$name can be tapped once close enough', ({ id }) => {
    const shape = map.shapes.get(id)
    if (!shape) throw new Error('No shape')
    const { latitude, longitude } = shape.label
    expect(judgeAt(latitude, longitude, LOWEST_ALTITUDE)).toBe(id)
  })

  // The larger area of a tiny Country must leave its neighbours most of theirs.
  test.each(COUNTRIES)('most of $name still means itself', ({ id }) => {
    const shape = map.shapes.get(id)
    if (!shape) throw new Error('No shape')
    const [largest] = shape.rings.toSorted((a, b) => b.line.length - a.line.length)
    if (!largest) throw new Error('No land')
    const { west, east, south, north } = largest.bounds
    let [inside, right] = [0, 0]
    for (let row = 0.5; row < 12; row += 1) {
      for (let column = 0.5; column < 12; column += 1) {
        const at = {
          latitude: south + ((north - south) * row) / 12,
          longitude: west + ((east - west) * column) / 12,
        }
        if (landAt(map, at) !== id) continue
        inside += 1
        if (judgeAt(at.latitude, at.longitude, 0.5) === id) right += 1
      }
    }
    // Fewer points than this say nothing, and the test above covers so small a Country.
    expect(inside < 8 ? 1 : right / inside).toBeGreaterThan(0.5)
  })
})

describe('during a round', () => {
  const area = document.createElement('div')
  Object.defineProperties(area, {
    clientWidth: { value: PHONE.width },
    clientHeight: { value: PHONE.height },
  })

  beforeEach(() => {
    useLandmarkStore.setState({ map })
    quiz().choose({ kind: 'find', area: 'world' })
  })
  afterEach(() => {
    quiz().close()
    useLandmarkStore.setState(useLandmarkStore.getInitialState())
    useGlobeStore.setState(useGlobeStore.getInitialState())
  })

  test('nothing is taken before it starts or after it ends', () => {
    over(0.5, 37.9)
    expect(tapInQuiz(area, MIDDLE)).toBe(false)
    quiz().open()
    expect(tapInQuiz(area, MIDDLE)).toBe(false)
    expect(pointInQuiz(area, MIDDLE)).toBe(false)
  })

  test('the sea and a Territory ask for another try, and a Country is an answer', () => {
    quiz().start(SOME_COUNTRIES)
    over(35, -40)
    expect(tapInQuiz(area, MIDDLE)).toBe(true)
    expect(quiz()).toMatchObject({ stage: 'asking', missed: { territory: null, count: 1 } })
    over(72, -40)
    tapInQuiz(area, MIDDLE)
    expect(quiz()).toMatchObject({ stage: 'asking', missed: { territory: 'Greenland', count: 2 } })
    over(0.5, 37.9)
    tapInQuiz(area, MIDDLE)
    expect(quiz().answers).toMatchObject([{ given: { id: 'KE', label: 'Kenya' } }])
    // Another tap neither answers again nor opens a card.
    expect(tapInQuiz(area, MIDDLE)).toBe(true)
    expect(quiz().answers).toHaveLength(1)
    expect(useLandmarkStore.getState().picked).toBeNull()
  })

  test('the answer lights up only once there is one, and goes out as the round ends', () => {
    useLandmarkStore.getState().pick('FR')
    quiz().start(SOME_COUNTRIES)
    // Its card could have the answer on it.
    expect(useLandmarkStore.getState()).toMatchObject({ picked: null, lit: null })
    const id = quiz().questions[0]?.country.id
    quiz().answer({ id: 'KE', label: 'Kenya' })
    expect(useLandmarkStore.getState().lit).toBe(id)
    quiz().next()
    expect(useLandmarkStore.getState().lit).toBeNull()
    quiz().leave()
    expect(useLandmarkStore.getState().lit).toBeNull()
  })

  test('the mouse shows what a tap would mean, but only in “Find it”', () => {
    over(0.5, 37.9)
    quiz().start(SOME_COUNTRIES)
    expect(pointInQuiz(area, MIDDLE)).toBe(true)
    expect(useLandmarkStore.getState().pointed).toBe('KE')
    quiz().close()
    quiz().choose({ kind: 'name' })
    quiz().start(SOME_COUNTRIES)
    pointInQuiz(area, MIDDLE)
    expect(useLandmarkStore.getState().pointed).toBeNull()
    tapInQuiz(area, MIDDLE)
    expect(quiz().answers).toHaveLength(0)
  })
})
