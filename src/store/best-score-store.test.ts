import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { recallScores, useBestScoreStore } from './best-score-store.ts'

const KEY = 'gazer:quiz'
const { offer, clear } = useBestScoreStore.getState()
const scores = () => useBestScoreStore.getState().scores

beforeEach(() => {
  localStorage.clear()
  useBestScoreStore.setState({ scores: {} })
})
afterEach(() => void vi.restoreAllMocks())

test('a best score is kept, for each kind of quiz and each area', () => {
  expect(offer('find', 'world', 4)).toBe('best')
  expect(offer('find', 'africa', 7)).toBe('best')
  expect(offer('name', 'world', 2)).toBe('best')
  expect(scores()).toEqual({ 'find:world': 4, 'find:africa': 7, 'name:world': 2 })
  expect(recallScores()).toEqual(scores())
})

test('only a better one replaces it', () => {
  offer('find', 'world', 6)
  expect(offer('find', 'world', 5)).toBe('usual')
  expect(offer('find', 'world', 6)).toBe('usual')
  expect(scores()).toEqual({ 'find:world': 6 })
  expect(offer('find', 'world', 10)).toBe('best')
  expect(recallScores()).toEqual({ 'find:world': 10 })
})

test('none right is not a best score', () => {
  expect(offer('find', 'world', 0)).toBe('usual')
  expect(localStorage.getItem(KEY)).toBeNull()
})

test('another tab may have done better', () => {
  localStorage.setItem(KEY, JSON.stringify({ 'find:world': 9, 'name:asia': 3 }))
  expect(offer('find', 'world', 8)).toBe('usual')
  expect(scores()).toEqual({ 'find:world': 9, 'name:asia': 3 })
})

test('they can be cleared', () => {
  offer('find', 'world', 6)
  expect(clear()).toBe(true)
  expect(scores()).toEqual({})
  expect(localStorage.getItem(KEY)).toBeNull()
})

test.each(['not JSON', '3', 'null', '[]', '"text"'])('damaged scores are left out: %s', (kept) => {
  localStorage.setItem(KEY, kept)
  expect(recallScores()).toEqual({})
  expect(offer('find', 'world', 1)).toBe('best')
})

test('one damaged score does not lose the others', () => {
  const kept = {
    'find:world': 11,
    'find:asia': '7',
    'find:africa': 2.5,
    'name:mars': 4,
    'name:asia': -1,
    'name:europe': 8,
  }
  localStorage.setItem(KEY, JSON.stringify(kept))
  expect(recallScores()).toEqual({ 'name:europe': 8 })
})

test('storage that is full keeps nothing, and says so', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Full', 'QuotaExceededError')
  })
  expect(offer('find', 'world', 6)).toBe('lost')
  expect(scores()).toEqual({})
})

test('storage that is blocked keeps nothing, and says so', () => {
  vi.stubGlobal('localStorage', undefined)
  expect(recallScores()).toEqual({})
  expect(offer('find', 'world', 6)).toBe('lost')
  expect(clear()).toBe(false)
  vi.unstubAllGlobals()
})
