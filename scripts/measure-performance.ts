// Measures the last builds against the targets in PRD 6.6. Run `pnpm build`, `pnpm build:public` and
// `pnpm build:performance` first, and leave the computer alone meanwhile. Takes about six minutes:
//
//   pnpm measure                  the first frame, frames a second, and memory
//   pnpm measure first-frame      or any one of `first-frame`, `frames`, `globe`, `memory` and
//                                 `downloads`
//   pnpm measure downloads dist   only what one build downloads
//   pnpm measure long 30          uses the site for 30 minutes
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { cpus, platform, release } from 'node:os'
import { extname, join, normalize } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium, type BrowserContext, type CDPSession, type Page } from '@playwright/test'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
}
/** GitHub Pages compresses these, and nothing else. */
const COMPRESSED = new Set(['.html', '.js', '.css', '.svg', '.json', '.txt', '.bin'])

/** What each server has sent, compressed, since this was last emptied. */
const sentFiles = new Map<string, number>()

/** Serves a build as GitHub Pages would, compressed. `vite preview` does not compress. */
async function serve(folder: string): Promise<string> {
  const kept = new Map<string, Buffer>()
  const server = createServer((request, response) => {
    void (async () => {
      const { pathname } = new URL(request.url ?? '/', 'http://localhost')
      const file = join(
        folder,
        normalize(pathname.endsWith('/') ? `${pathname}index.html` : pathname),
      )
      const type = extname(file)
      try {
        const body = kept.get(file) ?? (await readFile(file))
        const sent = COMPRESSED.has(type) && !kept.has(file) ? gzipSync(body) : body
        kept.set(file, sent)
        sentFiles.set(pathname, sent.length)
        response.writeHead(200, {
          'content-type': TYPES[type] ?? 'application/octet-stream',
          ...(COMPRESSED.has(type) && { 'content-encoding': 'gzip' }),
        })
        response.end(sent)
      } catch {
        response.writeHead(404).end()
      }
    })()
  })
  server.unref()
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve))
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it is only ever text for a pipe
  return `http://localhost:${(server.address() as AddressInfo).port}`
}

/** What Chrome's own tools use for a phone on 4G, and Lighthouse's harsher one. */
const NETWORKS = {
  '4G (9 Mbit/s, 60 ms)': { megabits: 9, latency: 60 },
  'slow 4G (1.6 Mbit/s, 150 ms)': { megabits: 1.6, latency: 150 },
}
const BITS_PER_MEGABIT = 1_000_000
/** This much slower than here is about a mid-range phone's processor. */
const PHONE_SLOWDOWN = 4
const PHONE = {
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2.6,
  isMobile: true,
  hasTouch: true,
}

/** Notes when WebGL first draws after the controls are there, and when the page can next answer. */
const WATCH_FIRST_FRAME = `
  for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const draw = WebGL2RenderingContext.prototype[name]
    WebGL2RenderingContext.prototype[name] = function (...values) {
      if (!globalThis.firstFrame && document.querySelector('button')) {
        globalThis.firstFrame = -1
        requestAnimationFrame(() => setTimeout(() => { globalThis.firstFrame = performance.now() }))
      }
      return draw.apply(this, values)
    }
  }
`

/** Counts what the page asks the graphics card for and has not given back. */
const COUNT_GRAPHICS = `
  globalThis.graphics = { contexts: new Set(), held: new Map() }
  const getContext = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (...values) {
    const context = getContext.apply(this, values)
    if (context instanceof WebGL2RenderingContext) graphics.contexts.add(new WeakRef(context))
    return context
  }
  for (const kind of ['Texture', 'Buffer', 'Program', 'Framebuffer', 'VertexArray']) {
    const make = WebGL2RenderingContext.prototype['create' + kind]
    const remove = WebGL2RenderingContext.prototype['delete' + kind]
    WebGL2RenderingContext.prototype['create' + kind] = function () {
      const made = make.call(this)
      if (!graphics.held.has(this)) graphics.held.set(this, new Set())
      graphics.held.get(this).add(made)
      return made
    }
    WebGL2RenderingContext.prototype['delete' + kind] = function (made) {
      graphics.held.get(this)?.delete(made)
      return remove.call(this, made)
    }
  }
  globalThis.countGraphics = () => {
    // Losing a context gives back everything in it.
    for (const context of [...graphics.held.keys()]) {
      if (context.isContextLost()) graphics.held.delete(context)
    }
    return {
      contexts: graphics.held.size,
      objects: [...graphics.held.values()].reduce((sum, { size }) => sum + size, 0),
    }
  }
`

const browser = await chromium.launch({
  // The real graphics card, which a browser without a window does not use by itself.
  args: [...(platform() === 'darwin' ? ['--use-angle=metal'] : []), '--enable-precise-memory-info'],
})

async function openPhone(
  baseURL: string,
  script = '',
): Promise<{ context: BrowserContext; page: Page; tools: CDPSession }> {
  const context = await browser.newContext({ ...PHONE, baseURL, serviceWorkers: 'block' })
  // Nothing outside is asked for anything.
  await context.route(
    ({ hostname }) => hostname !== 'localhost',
    (route) => route.abort(),
  )
  if (script) await context.addInitScript(script)
  const page = await context.newPage()
  return { context, page, tools: await context.newCDPSession(page) }
}

/** Waits for something to be true in the page. Playwright's own way needs `eval`, which is refused. */
const until = (page: Page, condition: string) =>
  page.evaluate(`new Promise((resolve) => {
    const timer = setInterval(() => {
      if (!(${condition})) return
      clearInterval(timer)
      resolve()
    }, 50)
  })`)

async function measureFirstFrame() {
  for (const folder of ['dist-public', 'dist']) {
    const address = await serve(folder)
    for (const [name, { megabits, latency }] of Object.entries(NETWORKS)) {
      const times: number[] = []
      for (let run = 0; run < 5; run += 1) {
        const { context, page, tools } = await openPhone(address, WATCH_FIRST_FRAME)
        const throughput = (megabits * BITS_PER_MEGABIT) / 8
        await tools.send('Network.enable')
        await tools.send('Network.emulateNetworkConditions', {
          offline: false,
          latency,
          downloadThroughput: throughput,
          uploadThroughput: throughput,
        })
        await tools.send('Emulation.setCPUThrottlingRate', { rate: PHONE_SLOWDOWN })
        await page.goto('/')
        await until(page, 'globalThis.firstFrame > 0')
        times.push(Number(await page.evaluate('globalThis.firstFrame')))
        await context.close()
      }
      times.sort((a, b) => a - b)
      const seconds = times.map((time) => (time / 1000).toFixed(2))
      console.log(
        `First interactive frame, ${folder}, ${name}: ${seconds[2]} s (all: ${seconds.join(', ')})`,
      )
    }
  }
}

const MEASURING_PAGE = '/spikes/performance.html?quiet'

async function measureFrames(address: string) {
  for (const slowdown of [1, PHONE_SLOWDOWN]) {
    const { context, page, tools } = await openPhone(address)
    await page.goto(MEASURING_PAGE)
    await until(page, 'globalThis.measuring')
    await page.evaluate('measuring.whenReady()')
    await tools.send('Emulation.setCPUThrottlingRate', { rate: slowdown })
    const result: unknown = await page.evaluate('measuring.measureFrames(15)')
    console.log(`Frames, processor ${slowdown} times slower: ${JSON.stringify(result)}`)
    await context.close()
  }
}

async function measureGlobe(address: string) {
  for (const slowdown of [1, PHONE_SLOWDOWN]) {
    for (const from of ['far', 'middle', 'near']) {
      const { context, page, tools } = await openPhone(address)
      await page.goto(MEASURING_PAGE)
      await until(page, 'globalThis.measuring')
      await page.evaluate('measuring.whenReady()')
      await tools.send('Emulation.setCPUThrottlingRate', { rate: slowdown })
      const result: unknown = await page.evaluate(`measuring.measureGlobeFrames(15, '${from}')`)
      console.log(
        `Globe from ${from}, processor ${slowdown} times slower: ${JSON.stringify(result)}`,
      )
      await context.close()
    }
  }
}

/** What opening the site downloads, and then what each thing on the globe adds. */
async function measureDownloads(folder: string) {
  const address = await serve(folder)
  const { context, page } = await openPhone(address)
  const report = async (what: string) => {
    await page.waitForLoadState('networkidle')
    const files = [...sentFiles].toSorted(([, a], [, b]) => b - a)
    const total = files.reduce((sum, [, size]) => sum + size, 0)
    console.log(`Downloads, ${folder}, ${what}: ${(total / 1000).toFixed(1)} kB`)
    for (const [name, size] of files) console.log(`  ${(size / 1000).toFixed(1)} kB ${name}`)
    sentFiles.clear()
  }
  sentFiles.clear()
  await page.addInitScript(
    `localStorage.setItem('gazer:place', '{"name":"Greenwich","latitude":51.4779,"longitude":0,"heightKm":0}')`,
  )
  await page.goto('/')
  await report('first load')
  await page.getByText('Globe', { exact: true }).click()
  await page.waitForTimeout(2000)
  await report('opening the globe')
  const zoomIn = page.getByRole('button', { name: 'Zoom in' })
  for (let press = 0; press < 5; press += 1) await zoomIn.click()
  await page.waitForTimeout(2000)
  await report('zooming in')
  await context.close()
}

async function readMemory(page: Page, tools: CDPSession) {
  // Twice, because the first can free things that hold on to others.
  await tools.send('HeapProfiler.collectGarbage')
  await tools.send('HeapProfiler.collectGarbage')
  const { metrics } = await tools.send('Performance.getMetrics')
  const read = (name: string) => metrics.find((metric) => metric.name === name)?.value ?? 0
  const graphics: unknown = await page.evaluate('countGraphics()')
  return `${(read('JSHeapUsedSize') / 1_000_000).toFixed(1)} MB, ${read('Nodes')} nodes, ${read('JSEventListeners')} listeners, graphics ${JSON.stringify(graphics)}`
}

async function measureMemory(address: string) {
  const { context, page, tools } = await openPhone(address, COUNT_GRAPHICS)
  await tools.send('Performance.enable')
  await page.goto(MEASURING_PAGE)
  await until(page, 'globalThis.measuring')
  await page.evaluate('measuring.whenReady()')
  console.log(`Memory at first: ${await readMemory(page, tools)}`)
  for (let round = 4; round <= 20; round += 4) {
    await page.evaluate('measuring.goRound(4)')
    console.log(`Memory after all four views ${round} times: ${await readMemory(page, tools)}`)
  }
  await context.close()
}

async function keepUsing(address: string, minutes: number) {
  const { context, page, tools } = await openPhone(address, COUNT_GRAPHICS)
  const problems: string[] = []
  page.on('pageerror', (error) => problems.push(String(error)))
  page.on('crash', () => problems.push('the page crashed'))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })
  await tools.send('Performance.enable')
  await page.goto(MEASURING_PAGE)
  await until(page, 'globalThis.measuring')
  await page.evaluate('measuring.whenReady()')
  const started = Date.now()
  const report = async () =>
    console.log(
      `${Math.round((Date.now() - started) / 60_000)} min: ${await readMemory(page, tools)}, ${problems.length} problems`,
    )
  await report()
  while (Date.now() - started < minutes * 60_000) {
    await page.evaluate('measuring.keepUsing(2)')
    await report()
  }
  const inPage: unknown = await page.evaluate('measuring.problems')
  console.log(`Unhandled errors in ${minutes} minutes: ${JSON.stringify({ problems, inPage })}`)
  if (problems.length > 0) process.exitCode = 1
  await context.close()
}

const [part = 'all', value] = process.argv.slice(2)
console.log(`${cpus()[0]?.model}, ${platform()} ${release()}, Chromium ${browser.version()}`)
const performanceAddress = await serve('dist-performance')
// One at a time, so that none slows another down.
if (part === 'all' || part === 'first-frame') await measureFirstFrame()
if (part === 'all' || part === 'frames') await measureFrames(performanceAddress)
if (part === 'all' || part === 'globe') await measureGlobe(performanceAddress)
if (part === 'all' || part === 'downloads') await measureDownloads(value ?? 'dist')
if (part === 'all' || part === 'memory') await measureMemory(performanceAddress)
if (part === 'long') await keepUsing(performanceAddress, Number(value ?? 30))
await browser.close()
