import { afterEach, describe, expect, test, vi } from 'vitest'
// Recorded on 2026-12-29. adsbdb publishes the same three in the tests of its MIT-licensed code.
import RECORDED from './adsbdb.fixture.json'
import { adsbdb } from './adsbdb.ts'

afterEach(() => vi.unstubAllGlobals())

/** Makes adsbdb answer with `body`. No test calls the real one. */
function answerWith(body: unknown, status = 200) {
  const text = typeof body === 'string' ? body : JSON.stringify(body)
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(text, { status }))
  vi.stubGlobal('fetch', fetch)
  return fetch
}

describe('a recorded match', () => {
  test('gives the airline and both airports', async () => {
    answerWith(RECORDED.ACA959)
    expect(await adsbdb.fetchRoute('ACA959')).toEqual({
      airline: 'Air Canada',
      airports: [
        { city: 'Montréal', code: 'YUL' },
        { city: 'San José', code: 'SJO' },
      ],
    })
  })

  test('may have a stop on the way', async () => {
    answerWith(RECORDED.QFA31)
    const route = await adsbdb.fetchRoute('QFA31')
    expect(route?.airports.map(({ code }) => code)).toEqual(['SYD', 'SIN', 'LHR'])
  })

  test('may have no airline, and an airport with no code that travellers know', async () => {
    answerWith(RECORDED.N154CA)
    expect(await adsbdb.fetchRoute('N154CA')).toEqual({
      airline: null,
      airports: [
        { city: 'Hartford', code: 'BDL' },
        { city: 'Indianapolis', code: 'KHFY' },
      ],
    })
  })
})

test('sends the callsign and nothing else', async () => {
  const fetch = answerWith(RECORDED.ACA959)
  await adsbdb.fetchRoute('aca959')
  expect(fetch).toHaveBeenCalledTimes(1)
  const [url, options] = fetch.mock.calls[0] ?? []
  expect(url).toBe('https://api.adsbdb.com/v0/callsign/ACA959')
  expect(options).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' })
  expect(options).not.toHaveProperty('headers')
  expect(options).not.toHaveProperty('body')
})

test('a recorded answer of no match', async () => {
  answerWith('{"response":"unknown callsign"}', 404)
  expect(await adsbdb.fetchRoute('ZZZ999')).toBeNull()
})

test('a match by an airline’s two-letter code is a different flight', async () => {
  const { flightroute } = RECORDED.ACA959.response
  answerWith({ response: { flightroute: { ...flightroute, callsign: 'AC959' } } })
  expect(await adsbdb.fetchRoute('AC959')).toBeNull()
})

test.each(['', 'A1', 'TOOLONG12', '../stats', 'BAW 123', '????????'])(
  'the callsign %j is not sent',
  async (callsign) => {
    const fetch = answerWith(RECORDED.ACA959)
    expect(await adsbdb.fetchRoute(callsign)).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  },
)

const { flightroute } = RECORDED.ACA959.response

test.each([
  ['an airport is missing', { destination: null }],
  ['an airport is malformed', { origin: { municipality: 7 } }],
  ['the stop on the way is malformed', { midpoint: {} }],
  ['it starts and ends at the same airport', { destination: flightroute.origin }],
])('only the airline is given when %s', async (_, changes) => {
  answerWith({ response: { flightroute: { ...flightroute, ...changes } } })
  expect(await adsbdb.fetchRoute('ACA959')).toEqual({ airline: 'Air Canada', airports: [] })
})

test.each([429, 500])('HTTP %i is an error', async (status) => {
  answerWith('{"response":"no"}', status)
  await expect(adsbdb.fetchRoute('ACA959')).rejects.toMatchObject({ name: 'SourceError' })
})

test('no connection is an error', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  await expect(adsbdb.fetchRoute('ACA959')).rejects.toMatchObject({ name: 'SourceError' })
})

test.each(['', '<html>', 'null', '[]', '{}', '{"response":"what"}', '{"response":{}}'])(
  'the malformed response %j is an error',
  async (body) => {
    answerWith(body)
    await expect(adsbdb.fetchRoute('ACA959')).rejects.toMatchObject({ name: 'SourceError' })
  },
)
