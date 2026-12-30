import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { recallPlace, useObserverStore } from './observer-store.ts'

const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: -0.0015, heightKm: 0.046 }

beforeEach(() => useObserverStore.getState().forgetPlace())
afterEach(() => vi.restoreAllMocks())

test('remembers the chosen place for the next visit', () => {
  useObserverStore.getState().choosePlace(GREENWICH)

  expect(useObserverStore.getState().place).toEqual(GREENWICH)
  expect(recallPlace()).toEqual(GREENWICH)
})

test('forgets it completely', () => {
  useObserverStore.getState().choosePlace(GREENWICH)
  useObserverStore.getState().forgetPlace()

  expect(useObserverStore.getState().place).toBeNull()
  expect(localStorage).toHaveLength(0)
})

test('remembers the time zone of a place that says what it is', () => {
  const place = { ...GREENWICH, timeZone: 'Europe/London' }
  useObserverStore.getState().choosePlace(place)
  expect(recallPlace()).toEqual(place)
})

test.each([
  'not json',
  'null',
  '[]',
  '{"name":"Nowhere"}',
  '{"name":"Nowhere","latitude":91,"longitude":0,"heightKm":0}',
  '{"name":"Nowhere","latitude":"51","longitude":0,"heightKm":0}',
  '{"name":"Nowhere","latitude":51,"longitude":0,"heightKm":0,"timeZone":1}',
  '{"name":"Nowhere","latitude":null,"longitude":0,"heightKm":0}',
])('ignores a damaged record: %s', (text) => {
  localStorage.setItem('gazer:place', text)
  expect(recallPlace()).toBeNull()
})

function blocked(): never {
  throw new DOMException('Blocked', 'SecurityError')
}

test('still works when the browser blocks storage', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)

  useObserverStore.getState().choosePlace(GREENWICH)

  expect(useObserverStore.getState().place).toEqual(GREENWICH)
  expect(recallPlace()).toBeNull()
})
