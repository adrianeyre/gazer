import { readFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type BrowserContext, type Page } from '@playwright/test'

export const NOW = new Date('2026-12-29T18:00:00Z')
export const GREENWICH = { latitude: 51.4779, longitude: 0 }

/** It hangs in the air due north and 20 degrees up, which is the middle of the view at first. */
export const PLANE = {
  hex: 'abc123',
  flight: 'TEST123',
  t: 'A320',
  lat: 51.7225,
  lon: 0,
  alt_baro: 33_000,
  gs: 0,
  track: 90,
  seen_pos: 0,
}

const STATIONS = readFileSync('src/data/satellites/stations.fixture.csv', 'utf8')

/**
 * Lists this many satellites, by repeating a few under other names and numbers. If they are spread
 * out, they are all round the Earth, so that some are Overhead at any time.
 */
function makeSatellites(name: string, count: number, firstNumber: number, isSpread = false) {
  const [header = '', ...rows] = STATIONS.trimEnd().split(/\r?\n/)
  const columns = header.split(',')
  const catalogueColumn = columns.indexOf('NORAD_CAT_ID')
  const made = Array.from({ length: count }, (_, index) => {
    const values = (rows[index % rows.length] ?? '').split(',')
    values[0] = `${name}${index}`
    values[catalogueColumn] = String(firstNumber + index)
    if (isSpread) {
      values[columns.indexOf('MEAN_ANOMALY')] = String((index * 7) % 360)
      values[columns.indexOf('RA_OF_ASC_NODE')] = String((index * 360) / count)
    }
    return values.join(',')
  })
  return `${[header, ...made].join('\n')}\n`
}

/** CelesTrak's groups, with about as many satellites as it takes for the site to believe them. */
const GROUPS = new Map([
  ['stations', STATIONS],
  ['visual', makeSatellites('BRIGHT ', 120, 90_000)],
  ['active', makeSatellites('STARLINK-', 10_000, 200_000, true)],
])

/** Stands in for YouTube's player, which must never be asked for by a test. */
const PLAYER = '<!doctype html><title>Player</title><body style="background:#123">'
/** Any picture will do for NOAA's. */
const EARTH = readFileSync('src/data/cameras/iss-poster.webp')

const ROUTE = {
  callsign: PLANE.flight,
  airline: { name: 'Test Air' },
  origin: { municipality: 'London', iata_code: 'LHR' },
  destination: { municipality: 'Doha', iata_code: 'DOH' },
}

/** Answers for every outside service, and lists any request that has no answer here. */
export async function mockNetwork(context: BrowserContext): Promise<string[]> {
  const unexpected: string[] = []
  const headers = { 'access-control-allow-origin': '*' }
  await context.route(
    ({ hostname, protocol }) => hostname !== 'localhost' && protocol !== 'blob:',
    async (route) => {
      const { hostname, searchParams } = new URL(route.request().url())
      if (hostname === 'avioadsb.org') {
        await route.fulfill({ json: { ac: [PLANE] }, headers })
      } else if (hostname === 'celestrak.org') {
        const body = GROUPS.get(searchParams.get('GROUP') ?? '') ?? ''
        await route.fulfill({ body, contentType: 'text/csv', headers })
      } else if (hostname === 'api.adsbdb.com') {
        await route.fulfill({ json: { response: { flightroute: ROUTE } }, headers })
      } else if (hostname === 'www.youtube-nocookie.com') {
        await route.fulfill({ body: PLAYER, contentType: 'text/html' })
      } else if (hostname === 'cdn.star.nesdis.noaa.gov') {
        await route.fulfill({ body: EARTH, contentType: 'image/webp' })
      } else {
        unexpected.push(route.request().url())
        await route.abort()
      }
    },
  )
  return unexpected
}

/** Everything that must not happen, however a test goes. */
export interface Trouble {
  /** Errors that nobody handled. */
  errors: string[]
  /** Whatever the Content Security Policy refused. */
  refused: string[]
  /** Requests to anywhere without an answer here. */
  unexpected: string[]
}

export const NO_TROUBLE: Trouble = { errors: [], refused: [], unexpected: [] }

/** Runs in every page before the site does. Text, because the types here are for Node.js. */
const WATCH = `
  document.addEventListener('securitypolicyviolation', ({ violatedDirective, blockedURI }) =>
    reportRefused(violatedDirective + ': ' + blockedURI),
  )
  // Drawing without a graphics card is slow, so the suggestion would come at any moment. A blank page
  // has nowhere to keep this.
  if (location.protocol === 'http:') localStorage.setItem('gazer:performance-suggested', 'yes')
`

/** The notice about planes would cover what other tests press. */
const READ_PLANES_NOTICE = `
  if (location.protocol === 'http:') localStorage.setItem('gazer:planes-notice', 'read')
`

/** Gets a browser ready to stand in Greenwich on a dark evening, and watches for trouble. */
export async function prepare(
  context: BrowserContext,
  { hasReadPlanesNotice = true } = {},
): Promise<Trouble> {
  const trouble: Trouble = { errors: [], refused: [], unexpected: await mockNetwork(context) }
  context.on('weberror', (webError) => trouble.errors.push(String(webError.error())))
  context.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) trouble.refused.push(message.text())
  })
  await context.exposeBinding('reportRefused', (_, what: string) => trouble.refused.push(what))
  await context.addInitScript(WATCH)
  if (hasReadPlanesNotice) await context.addInitScript(READ_PLANES_NOTICE)
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation(GREENWICH)
  return trouble
}

/** Opens the site at a fixed time. */
export async function open(context: BrowserContext, path = '/', opened?: Page): Promise<Page> {
  const page = opened ?? (await context.newPage())
  await page.clock.install({ time: NOW })
  await page.goto(path)
  return page
}

/** Runs in a page, and is done once everything that fades or slides in has got there. */
export const SETTLED =
  'Promise.allSettled(document.getAnimations().filter(({ effect }) => effect.getTiming().iterations !== Infinity).map(({ finished }) => finished)).then(() => true)'

/** Checks what is on the screen now against WCAG AA, with its real colours. */
export async function expectAccessible(page: Page) {
  // Something half faded in has colours that nobody reads.
  await page.evaluate(SETTLED)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  expect(
    violations.flatMap(({ id, nodes }) =>
      nodes.map(({ html, failureSummary }) => `${id}: ${html}\n${failureSummary}`),
    ),
  ).toEqual([])
}
