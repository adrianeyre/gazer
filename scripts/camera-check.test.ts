import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { STREAMS } from '../src/data/cameras/addresses.ts'
import { CAMERAS } from '../src/data/cameras/cameras.ts'
import {
  countFailures,
  datedNames,
  judgePicture,
  judgePlayer,
  PICTURES_TO_CHECK,
  STREAMS_TO_CHECK,
} from './camera-check.ts'

const NOW = Date.parse('2026-12-29T18:00:00Z')

/** YouTube's page for a frame, cut down to where it says whether the video can play. */
const makePage = (previewPlayabilityStatus: unknown) =>
  `<script>ytcfg.set({"a":1,"embedded_player_response":${JSON.stringify(
    JSON.stringify({ embedPreview: { title: 'A "quoted" title' }, previewPlayabilityStatus }),
  )},"b":2})</script>`

/** What YouTube really answered on 2026-12-29, without the parts that nothing reads. */
const LIVE = {
  status: 'OK',
  playableInEmbed: true,
  liveStreamability: {
    liveStreamabilityRenderer: {
      videoId: STREAMS.inside,
      broadcastId: '13',
      pollDelayMs: '15000',
    },
  },
}
const makeRefusal = (status: string, reason: string, description?: string) => ({
  status,
  reason,
  errorScreen: {
    playerInterstitialRenderer: {
      content: {
        interstitialViewModel: {
          title: { content: 'Video unavailable' },
          ...(description && { description: { content: description } }),
        },
      },
    },
  },
})
const ENDED = makeRefusal(
  'UNPLAYABLE',
  'This live stream recording is not available.',
  'This live stream recording is not available.',
)
const BLOCKED = makeRefusal(
  'UNPLAYABLE',
  'Video unavailable',
  'Playback on other websites has been disabled by the video owner',
)
const MISSING = makeRefusal('ERROR', 'This video is unavailable')
const RECORDING = { status: 'OK', playableInEmbed: true }

describe('a stream', () => {
  test('works if it is live and may be played on other sites', () => {
    expect(judgePlayer(200, makePage(LIVE))).toBeNull()
  })

  test.each([
    ['ended', ENDED, /UNPLAYABLE\. This live stream recording is not available\.$/],
    ['blocked on other sites', BLOCKED, /disabled by the video owner/],
    ['missing', MISSING, /ERROR\. This video is unavailable$/],
    ['only a recording', RECORDING, /not live/],
    ['live, but not for other sites', { ...LIVE, playableInEmbed: false }, /other sites/],
  ])('is reported if it is %s', (_, playability, problem) => {
    expect(judgePlayer(200, makePage(playability))).toMatch(problem)
  })

  test('is reported if YouTube fails, or answers in another way', () => {
    expect(judgePlayer(503, makePage(LIVE))).toMatch(/status 503/)
    for (const page of ['', '<html></html>', makePage(undefined), makePage(LIVE).slice(0, 90)]) {
      expect(judgePlayer(200, page)).toMatch(/cannot tell/)
    }
  })
})

describe('a picture', () => {
  const GOOD = {
    status: 200,
    type: 'image/jpeg',
    lastModified: 'Tue, 29 Dec 2026 17:45:00 GMT',
  }

  test('works if it can be fetched and is less than a day old', () => {
    expect(judgePicture(GOOD, NOW)).toBeNull()
    expect(judgePicture({ ...GOOD, lastModified: 'Mon, 28 Dec 2026 18:00:01 GMT' }, NOW)).toBeNull()
  })

  test.each([
    [{ status: 404 }, /status 404/],
    [{ type: 'text/html' }, /text\/html instead/],
    [{ type: null }, /something instead/],
    [{ lastModified: null }, /no longer says when/],
    [{ lastModified: 'Mon, 28 Dec 2026 17:00:00 GMT' }, /25 hours old/],
  ])('is reported with %j', (changes, problem) => {
    expect(judgePicture({ ...GOOD, ...changes }, NOW)).toMatch(problem)
  })

  test('is looked for under the time of its scan too, which is how the site asks for it', () => {
    const [first] = datedNames('goes-19', 678, GOOD.lastModified)
    expect(first).toBe(
      'https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/20263631730_GOES19-ABI-FD-GEOCOLOR-678x678.jpg',
    )
  })
})

describe('reporting', () => {
  test('waits for a second failure in a row, for each camera by itself', () => {
    const first = countFailures(
      {},
      new Map([
        ['A', 'Gone.'],
        ['B', null],
      ]),
    )
    expect(first).toEqual({ failures: { A: 1 }, toReport: [] })
    const second = countFailures(
      first.failures,
      new Map([
        ['A', 'Gone.'],
        ['B', 'Gone.'],
      ]),
    )
    expect(second).toEqual({ failures: { A: 2, B: 1 }, toReport: ['A'] })
    const third = countFailures(
      second.failures,
      new Map([
        ['A', 'Gone.'],
        ['B', null],
      ]),
    )
    expect(third).toEqual({ failures: { A: 3 }, toReport: ['A'] })
  })

  test('starts again once a camera works', () => {
    const { failures } = countFailures({ A: 5 }, new Map([['A', null]]))
    expect(countFailures(failures, new Map([['A', 'Gone.']])).toReport).toEqual([])
  })

  test('covers every stream and every satellite, each under a name of its own', () => {
    expect(STREAMS_TO_CHECK.map(({ stream }) => stream)).toEqual(Object.keys(STREAMS))
    expect(PICTURES_TO_CHECK.map(({ satellite }) => satellite)).toEqual(
      CAMERAS.flatMap(({ name }) => (name === 'iss' ? [] : [name])),
    )
    const names = [...STREAMS_TO_CHECK, ...PICTURES_TO_CHECK].map(({ name }) => name)
    expect(new Set(names).size).toBe(4)
  })
})

test('the workflow may only read the code and write issues, and needs no key', () => {
  const workflow = readFileSync('.github/workflows/cameras.yml', 'utf8')
  const [, permissions] = /^permissions:\n((?: {2}.+\n)+)/m.exec(workflow) ?? []
  expect(permissions).toBe('  contents: read\n  issues: write\n')
  expect(workflow).not.toContain('secrets.')
})
