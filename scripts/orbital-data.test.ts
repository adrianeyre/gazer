import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { copyOrbitalData } from './orbital-data.ts'

const NOW = Date.parse('2026-12-29T12:00:00Z')
const HOUR = 3_600_000
const LIVE_SITE = 'https://gazer.example/'

const [header = '', row = ''] = readFileSync(
  'src/data/satellites/stations.fixture.csv',
  'utf8',
).split('\r\n')
const CSV = [header, ...Array.from({ length: 100 }, () => row), ''].join('\r\n')

const celesTrak = vi.fn<(url: string) => Promise<Response>>()
const site = vi.fn<(url: string) => Promise<Response>>()
const refuse = async () => new Response('Forbidden', { status: 403 })
let folder = ''

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  folder = mkdtempSync(join(tmpdir(), 'gazer-'))
  celesTrak.mockReset().mockImplementation(async () => new Response(CSV))
  site
    .mockReset()
    .mockImplementation(async () => Response.json({ csv: CSV, fetchedAt: NOW - 30 * HOUR }))
  vi.stubGlobal('fetch', async (url: string) =>
    (url.startsWith('https://celestrak.org/') ? celesTrak : site)(url),
  )
})
afterEach(() => {
  rmSync(folder, { recursive: true })
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const copy = () => copyOrbitalData(folder, LIVE_SITE)
const read = (group: string): unknown =>
  JSON.parse(readFileSync(join(folder, `orbital-data/${group}.json`), 'utf8'))

test('copies both groups from CelesTrak, and leaves the live site alone', async () => {
  await copy()
  expect(read('stations')).toEqual({ csv: CSV, fetchedAt: NOW })
  expect(read('visual')).toEqual({ csv: CSV, fetchedAt: NOW })
  expect(site).not.toHaveBeenCalled()
})

test('copies from the live site if CelesTrak fails, keeping the age of the data', async () => {
  celesTrak.mockImplementation(refuse)
  const [line] = await copy()
  expect(line).toContain('the live site, because CelesTrak failed (HTTP 403)')
  expect(site.mock.calls.map(([url]) => url)).toEqual([
    'https://gazer.example/orbital-data/stations.json',
    'https://gazer.example/orbital-data/visual.json',
  ])
  expect(read('stations')).toEqual({ csv: CSV, fetchedAt: NOW - 30 * HOUR })
})

test('stops the deploy if neither has a usable copy', async () => {
  celesTrak.mockImplementation(refuse)
  site.mockImplementation(async () => new Response('Not found', { status: 404 }))
  await expect(copy()).rejects.toThrow('No copy of stations. CelesTrak: HTTP 403.')
  expect(existsSync(join(folder, 'orbital-data'))).toBe(false)
})

test('does not ask CelesTrak again within 2 hours', async () => {
  await copy()
  vi.setSystemTime(NOW + 2 * HOUR - 1)
  await copy()
  expect(celesTrak).toHaveBeenCalledTimes(2)
  vi.setSystemTime(NOW + 2 * HOUR)
  await copy()
  expect(celesTrak).toHaveBeenCalledTimes(4)
})
