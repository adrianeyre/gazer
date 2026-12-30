import { afterEach, describe, expect, test, vi } from 'vitest'
// Recorded on 2026-12-29 and cut to three aircraft. Data: AvioADSB (CC BY-NC 4.0).
import RECORDED from './avioadsb.fixture.json?raw'
import { avioAdsb } from './avioadsb.ts'

const QUERY = { latitude: 51.4125, longitude: -0.18, radiusNm: 64 }

afterEach(() => vi.unstubAllGlobals())

/** Makes AvioADSB answer with `body`. No test calls the real one. */
function answerWith(body: string, headers: Record<string, string> = {}) {
  const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(new Response(body, { headers }))
  vi.stubGlobal('fetch', fetch)
  const answer = avioAdsb.fetchAircraft(QUERY)
  return { fetch, answer, aircraft: answer.then(({ aircraft }) => aircraft) }
}

test('turns a recorded response into aircraft', async () => {
  const { aircraft } = answerWith(RECORDED)
  const result = await aircraft
  expect(result).toHaveLength(3)
  expect(result[0]).toEqual({
    id: '4080bf',
    latitude: 51.47832,
    longitude: -0.05746,
    positionAgeSeconds: 0.7,
    onGround: false,
    geometricAltitudeFeet: null,
    barometricAltitudeFeet: 4150,
    groundSpeedKnots: 154,
    trackDegrees: 270,
    headingDegrees: null,
    verticalRateFeetPerMinute: -384,
    callsign: 'BAW21ML',
    registration: 'G-ZBLK',
    typeCode: 'B78X',
    category: null,
  })
})

test('asks for a point and radius, with no key, cookies or page address', async () => {
  const { aircraft, fetch } = answerWith('{"ac":[]}')
  expect(await aircraft).toEqual([])
  const [url, options] = fetch.mock.calls[0] ?? []
  expect(url).toBe('https://avioadsb.org/v1/point/51.4125/-0.1800/64')
  expect(options).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' })
  expect(options).not.toHaveProperty('headers')
})

test.each([
  ['95', 95],
  ['0', 0],
  ['soon', null],
  [undefined, null],
])('a remaining quota of %j is read as %j', async (value, expected) => {
  const { answer } = answerWith('{"ac":[]}', value ? { 'X-RateLimit-Remaining': value } : {})
  expect(await answer).toMatchObject({ quotaRemaining: expected })
})

test('says when the quota resets', async () => {
  vi.useFakeTimers({ now: 0 })
  const { answer } = answerWith('{"ac":[]}', { 'X-RateLimit-Reset': '43925' })
  expect(await answer).toMatchObject({ quotaResetsAt: 43_925_000 })
  vi.useRealTimers()
})

// The headers of the first were recorded on 2026-12-29.
test.each([
  ['asked twice in 10 seconds', { 'Retry-After': '10', left: '61' }, 10, false],
  ['out of requests for the day', { 'Retry-After': '43455', left: '0' }, 43_455, true],
  ['out of requests, but without saying how long to wait', { left: '0' }, 43_455, true],
])('a refusal when %s', async (_, { left, ...headers }, seconds, isQuotaUsedUp) => {
  const response = new Response('{}', {
    status: 429,
    headers: { ...headers, 'X-RateLimit-Remaining': left, 'X-RateLimit-Reset': '43455' },
  })
  vi.stubGlobal('fetch', async () => response)
  await expect(avioAdsb.fetchAircraft(QUERY)).rejects.toMatchObject({
    retryAfterMs: seconds * 1000,
    isQuotaUsedUp,
  })
})

describe('malformed data', () => {
  const good = { hex: 'ABC123', lat: 51, lon: -1 }

  test('missing or senseless values become null', async () => {
    const record = { ...good, flight: '   ', alt_baro: '3000', alt_geom: null, track: 720, gs: -5 }
    const [aircraft] = await answerWith(JSON.stringify({ ac: [record] })).aircraft
    expect(aircraft).toEqual({
      id: 'abc123',
      latitude: 51,
      longitude: -1,
      positionAgeSeconds: null,
      onGround: false,
      geometricAltitudeFeet: null,
      barometricAltitudeFeet: null,
      groundSpeedKnots: null,
      trackDegrees: null,
      headingDegrees: null,
      verticalRateFeetPerMinute: null,
      callsign: null,
      registration: null,
      typeCode: null,
      category: null,
    })
  })

  test('aircraft on the ground are marked, and airport vehicles are left out', async () => {
    const parked = { ...good, alt_baro: 'ground' }
    const vehicle = { ...good, hex: '42592e', category: 'C2' }
    const { aircraft } = answerWith(JSON.stringify({ ac: [parked, vehicle] }))
    expect(await aircraft).toEqual([
      expect.objectContaining({ id: 'abc123', onGround: true, barometricAltitudeFeet: null }),
    ])
  })

  test('a bad record is dropped and the rest are kept', async () => {
    const bad = [
      null,
      'text',
      [],
      {},
      { ...good, hex: 'xyz' },
      { ...good, lat: undefined },
      { ...good, lat: '51' },
      { ...good, lat: 91 },
      { ...good, lon: 181 },
    ]
    const { aircraft } = answerWith(JSON.stringify({ ac: [...bad, good] }))
    expect((await aircraft).map(({ id }) => id)).toEqual(['abc123'])
  })

  test.each(['', '<html>', '{"ac":[{"hex"', 'null', '[]', '{}', '{"ac":{}}', '{"ac":[{},{}]}'])(
    'the whole response %j is an error',
    async (body) => {
      await expect(answerWith(body).aircraft).rejects.toThrow(
        expect.objectContaining({ name: 'SourceError' }),
      )
    },
  )
})
