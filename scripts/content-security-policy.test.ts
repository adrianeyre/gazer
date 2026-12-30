import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { PUBLIC_SITE } from '../src/data/public-site.ts'
import { makePolicy } from './content-security-policy.ts'

const PAGE = readFileSync('index.html', 'utf8')
const ALL = { hasPlanes: true, hasRoutes: true }

const read = (policy: string) =>
  new Map(
    policy.split('; ').map((part): [string, string[]] => {
      const [name = '', ...sources] = part.split(' ')
      return [name, sources]
    }),
  )
const outside = (policy: string) =>
  [...read(policy).values()].flat().filter((source) => source.startsWith('http'))

/** The Onboard Cameras, which every build has. */
const CAMERAS = ['https://cdn.star.nesdis.noaa.gov', 'https://www.youtube-nocookie.com']

test('only the cameras and the three sources of data are allowed besides the site itself', () => {
  expect(outside(makePolicy(PAGE, ALL))).toEqual([
    ...CAMERAS,
    'https://celestrak.org',
    'https://avioadsb.org',
    'https://api.adsbdb.com',
  ])
})

test('a source that is switched off is not allowed', () => {
  expect(outside(makePolicy(PAGE, { hasPlanes: true, hasRoutes: false }))).toEqual([
    ...CAMERAS,
    'https://celestrak.org',
    'https://avioadsb.org',
  ])
  expect(outside(makePolicy(PAGE, { hasPlanes: false, hasRoutes: false }))).toEqual([
    ...CAMERAS,
    'https://celestrak.org',
  ])
})

test.each([ALL, PUBLIC_SITE])(
  'YouTube may only be in a frame, and NOAA may only send pictures, with %j',
  (features) => {
    const policy = read(makePolicy(PAGE, features))
    expect(policy.get('frame-src')).toEqual(['https://www.youtube-nocookie.com'])
    expect(policy.get('img-src')).toEqual([
      "'self'",
      'data:',
      'blob:',
      'https://cdn.star.nesdis.noaa.gov',
    ])
    const others = [...policy].filter(([name]) => name !== 'frame-src' && name !== 'img-src')
    expect(others.flatMap(([, sources]) => sources).join(' ')).not.toMatch(/youtube|noaa/)
  },
)

test('nothing is allowed unless it is listed, and nothing written into the page can run', () => {
  const policy = read(makePolicy(PAGE, PUBLIC_SITE))
  expect(policy.get('default-src')).toEqual(["'none'"])
  expect([...policy.values()].flat()).not.toContain("'unsafe-inline'")
  expect([...policy.values()].flat()).not.toContain("'unsafe-eval'")
})

test('the one script in the page is known by its contents', () => {
  const [, code = ''] = /<script>([\s\S]*?)<\/script>/.exec(PAGE) ?? []
  const hash = createHash('sha256').update(code).digest('base64')
  expect(read(makePolicy(PAGE, ALL)).get('script-src')).toContain(`'sha256-${hash}'`)
})

test('the page itself loads nothing from anywhere else', () => {
  // The canonical address is only words to a browser.
  const page = PAGE.replace(/<link rel="canonical"[^>]*>/, '')
  expect(page).not.toMatch(/(src|href)="(https?:)?\/\//)
  expect(read(makePolicy(PAGE, ALL)).get('font-src')).toEqual(["'self'"])
})
