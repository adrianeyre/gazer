import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { stubImages } from './goes-images.fixture.ts'
import { mayLook, NO_PICTURES, useGoesStore, waitToLook } from './goes-store.ts'

const NOW = Date.parse('2026-12-29T18:06:00Z')
const MINUTE = 60_000
const pictures = () => useGoesStore.getState().pictures['goes-19']
const look = (width?: 678 | 1808) => void useGoesStore.getState().look('goes-19', width)
const at = (time: string) => Date.parse(`2026-12-29T${time}:00Z`)

let images: ReturnType<typeof stubImages>

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
  useGoesStore.setState({ pictures: { 'goes-19': NO_PICTURES, 'goes-18': NO_PICTURES } })
  images = stubImages()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

test('the first look is for the small one from the last scan', async () => {
  look()
  expect(pictures()).toMatchObject({ isLooking: true, picture: null })
  await images.load()
  expect(images.asked).toHaveLength(1)
  expect(images.asked[0]).toContain('/20263631750_GOES19-ABI-FD-GEOCOLOR-678x678.jpg')
  expect(pictures()).toMatchObject({
    isLooking: false,
    result: 'found',
    picture: { width: 678, scannedAt: at('17:50') },
  })
})

test('a scan that is late or missing gives way to the one before', async () => {
  look()
  await images.refuse()
  await images.load()
  expect(pictures().picture?.scannedAt).toBe(at('17:40'))
})

test('without any from the last hour, it shows whichever is the latest, without a time', async () => {
  look()
  for (let scan = 0; scan < 5; scan += 1) {
    // oxlint-disable-next-line no-await-in-loop -- each is asked for only after the one before
    await images.refuse()
  }
  await images.load()
  expect(images.asked.at(-1)).toMatch(/\/GEOCOLOR\/678x678\.jpg$/)
  expect(pictures().picture?.scannedAt).toBeNull()
})

test('a failure keeps the last picture, and waits ten minutes before asking again', async () => {
  look()
  await images.load()
  vi.setSystemTime(NOW + 10 * MINUTE)
  look()
  await images.refuseAll()
  expect(pictures()).toMatchObject({ result: 'failed', picture: { scannedAt: at('17:50') } })
  const count = images.asked.length
  vi.setSystemTime(NOW + 19 * MINUTE)
  expect(mayLook(pictures(), Date.now())).toBe(false)
  look()
  expect(images.asked).toHaveLength(count)
  vi.setSystemTime(NOW + 20 * MINUTE)
  expect(waitToLook(pictures(), Date.now())).toBe(0)
  look()
  expect(images.asked).toHaveLength(count + 1)
})

test('it downloads nothing when there can be nothing newer', async () => {
  look()
  await images.load()
  vi.setSystemTime(NOW + MINUTE)
  look()
  expect(images.asked).toHaveLength(1)
  expect(pictures().result).toBe('same')
})

test('the large one is only for whoever asks, and the next visit starts small again', async () => {
  look()
  await images.load()
  look(1808)
  await images.load()
  expect(images.asked[1]).toContain('1808x1808')
  expect(pictures().picture).toMatchObject({ width: 1808, scannedAt: at('17:50') })
  // It stays large while the window is open.
  vi.setSystemTime(NOW + 10 * MINUTE)
  look()
  await images.load()
  expect(images.asked[2]).toContain('1808x1808')
  useGoesStore.getState().leave('goes-19')
  look()
  expect(images.asked[3]).toContain('678x678')
})

test('closing the window gives up on a picture that is on its way', async () => {
  look()
  useGoesStore.getState().leave('goes-19')
  await images.load()
  expect(pictures()).toEqual(NO_PICTURES)
})
