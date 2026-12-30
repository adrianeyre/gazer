import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium, type Page } from '@playwright/test'
import type { BadgeId } from '../src/data/spotted/badges.ts'

/**
 * Takes the pictures in the README, all of one size, and draws the one that shows when someone shares
 * a link. `docs/design.md` says what to run first. It uses a copy of the orbits, and asks nobody else
 * for anything.
 */
const SITE = process.env.SITE ?? 'http://localhost:5212'
/** The same with the airlines and routes of planes, which the public site leaves out for now. */
const SITE_WITH_PLANES = 'http://localhost:5211'
const IMAGES = 'docs/images'
/** Early on the evening of the day it runs, because orbits are only right for a few days. */
const TIME = new Date(`${new Date().toISOString().slice(0, 10)}T18:30:00Z`)
/** How large every picture in the README is. */
const SIZE = { width: 1440, height: 900 }
const PHONE = { width: 390, height: 844 }
const PLACE = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }

/** Not a real flight. It is drawn like any other of its type. */
const PLANE = {
  hex: 'abc123',
  flight: 'GAZER1',
  t: 'A20N',
  lat: 51.62,
  lon: 0.05,
  alt_baro: 34_000,
  gs: 430,
  track: 250,
  baro_rate: 0,
  seen_pos: 0,
}

interface Shot {
  file: string
  /** What is after the "#" of a shared link. */
  view: string
  isPhone?: boolean
  hasPlane?: boolean
  appearance?: { mode?: string; theme?: string; isRed?: boolean }
  prepare?: (page: Page) => Promise<void>
  /** Leaves out everything but the picture. */
  isBare?: boolean
  /** Which Badges have been earned. */
  badges?: readonly BadgeId[]
  /** How many hours after the usual time it is. */
  later?: number
}

const press = (name: string | RegExp) => (page: Page) =>
  page.getByRole('button', { name }).first().click()
const drag = async (page: Page, title: string, x: number, y: number) => {
  const box = await page.getByRole('heading', { name: title }).boundingBox()
  if (!box) throw new Error(`${title} is not on the screen`)
  await page.mouse.move(box.x + 20, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(x, y, { steps: 10 })
  await page.mouse.up()
}
const link = (view: string, object: string) => `v=1&view=${view}&time=live&object=${object}`

const SHOTS: readonly Shot[] = [
  { file: 'sky', view: link('sky', 'constellation:Ori') },
  { file: 'plane', view: link('detail', 'aircraft:abc123'), hasPlane: true, later: -4 },
  { file: 'saturn', view: link('detail', 'body:Saturn') },
  { file: 'uranus', view: link('detail', 'body:Uranus') },
  { file: 'iss', view: link('detail', 'satellite:25544'), later: 40 / 60 },
  { file: 'mars', view: link('detail', 'body:Mars') },
  { file: 'hubble', view: link('detail', 'satellite:20580'), later: 40 / 60 },
  { file: 'globe', view: 'v=1&view=globe&time=live' },
  {
    file: 'around-earth',
    view: 'v=1&view=globe&time=live',
    prepare: async (page) => {
      for (let times = 0; times < 7; times += 1) await press('Zoom out')(page)
      await page.waitForTimeout(1500)
    },
  },
  { file: 'planets', view: 'v=1&view=solar&time=live' },
  {
    file: 'windows',
    view: link('globe', 'satellite:25544'),
    prepare: async (page) => {
      await drag(page, 'ISS', 160, 110)
      await press('Passes')(page)
      await drag(page, 'When to look up', 800, 110)
    },
  },
  {
    file: 'menu',
    view: 'v=1&view=sky&time=live',
    prepare: press(/^Menu$/),
  },
  {
    file: 'badges',
    view: 'v=1&view=sky&time=live',
    // The one with planes offers every Badge.
    hasPlane: true,
    badges: ['first-plane', 'five-types', 'iss', 'moon', 'constellations'],
    prepare: async (page) => {
      await press(/^Menu$/)(page)
      await press('Spotted Log')(page)
      await page.getByRole('dialog').getByRole('listitem').last().scrollIntoViewIfNeeded()
    },
  },
]
/** Side by side in one picture, so that it is as large as the others. */
const PHONES: readonly Shot[] = [
  { file: 'phone-sky', view: 'v=1&view=sky&time=live', isPhone: true },
  { file: 'phone-moon', view: link('detail', 'body:Moon'), isPhone: true },
  {
    file: 'phone-red',
    view: link('sky', 'constellation:Ori'),
    isPhone: true,
    appearance: { isRed: true },
  },
]
/** What the window for the ISS's camera shows before the video. Only by name, as nothing else needs it. */
const POSTER: Shot = {
  file: 'iss-poster',
  view: link('detail', 'satellite:25544'),
  later: 40 / 60,
  isBare: true,
}
const CARD: Shot = { file: 'card', view: link('detail', 'body:Saturn'), isBare: true }

mkdirSync(IMAGES, { recursive: true })
const browser = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu'] })

async function take(shot: Shot, size?: Size) {
  const { view, isPhone, hasPlane, appearance, prepare, isBare, badges = [], later = 0 } = shot
  const viewport = size ?? (isPhone ? PHONE : SIZE)
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: isPhone ? 2 : 1,
    hasTouch: isPhone === true,
    locale: 'en-GB',
    timezoneId: 'Europe/London',
    colorScheme: 'dark',
  })
  await context.route(
    ({ hostname, protocol }) => hostname !== 'localhost' && protocol.startsWith('http'),
    (route) =>
      hasPlane && route.request().url().includes('avioadsb.org')
        ? route.fulfill({
            json: { ac: [PLANE] },
            headers: { 'access-control-allow-origin': '*' },
          })
        : route.abort(),
  )
  const kept = {
    'gazer:place': JSON.stringify(PLACE),
    'gazer:tour': 'done',
    'gazer:performance-suggested': 'yes',
    'gazer:planes-notice': 'read',
    'gazer:spotted': JSON.stringify({
      entries: [],
      badges: Object.fromEntries(badges.map((id) => [id, TIME.getTime()])),
    }),
    'gazer:appearance': JSON.stringify({ mode: 'dark', ...appearance }),
  }
  await context.addInitScript(
    `for (const [key, value] of Object.entries(${JSON.stringify(kept)})) localStorage.setItem(key, value)`,
  )
  const page = await context.newPage()
  await page.clock.install({ time: TIME.getTime() + later * 3_600_000 })
  await page.goto(`${hasPlane ? SITE_WITH_PLANES : SITE}/#${view}`)
  // The flight there, and then the sharper pictures.
  await page.waitForTimeout(9000)
  // It says where something is, which only matters to whoever is at the place.
  const message = page.locator('output').filter({ hasText: 'in this link' })
  if (await message.isVisible()) await message.getByRole('button').click()
  await prepare?.(page)
  if (isBare) {
    await page.keyboard.press('Escape')
    // The site's Content Security Policy refuses any other style.
    await page.evaluate(`
      for (const one of document.querySelectorAll('.pointer-events-none')) one.style.visibility = 'hidden'
    `)
  }
  // The ring that shows where the keyboard is would be all that anyone sees.
  await page.evaluate('document.activeElement?.blur()')
  await page.waitForTimeout(600)
  const { width, height } = viewport
  const footer = isBare ? ((await page.locator('footer').boundingBox())?.height ?? 0) : 0
  const picture = await page.screenshot({
    clip: { x: 0, y: 0, width, height: height - footer },
  })
  await context.close()
  return picture
}

interface Size {
  width: number
  height: number
}

/** Makes a smaller file of a picture than PNG can. */
async function toWebp(picture: Uint8Array): Promise<Uint8Array> {
  const page = await browser.newPage()
  const url = await page.evaluate<string>(`(async () => {
    const image = new Image()
    image.src = 'data:image/png;base64,${Buffer.from(picture).toString('base64')}'
    await image.decode()
    const canvas = new OffscreenCanvas(image.width, image.height)
    canvas.getContext('2d').drawImage(image, 0, 0)
    const blob = await canvas.convertToBlob({ type: 'image/webp', quality: 0.86 })
    return new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.readAsDataURL(blob)
    })
  })()`)
  await page.close()
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')
}

/** The picture for links that are shared, at the size that Facebook, LinkedIn, X and others ask for. */
async function drawPhones(): Promise<Uint8Array> {
  const screens = await Promise.all(PHONES.map(async (shot) => await take(shot)))
  const page = await browser.newPage({ viewport: SIZE })
  await page.setContent(`
    <style>
      body { margin: 0; height: ${SIZE.height}px; display: flex; align-items: center; justify-content: center; gap: 72px; background: radial-gradient(circle at 50% 30%, #1b2550, #070b1f 75%) }
      img { height: 780px; border-radius: 44px; border: 9px solid #03050d; box-shadow: 0 0 0 1px #ffffff30, 0 24px 60px #0009 }
    </style>
    ${screens.map((one) => `<img src="data:image/png;base64,${Buffer.from(one).toString('base64')}">`).join('')}`)
  await page.evaluate(
    'Promise.all([...document.images].map((one) => one.decode())).then(() => true)',
  )
  const picture = await page.screenshot()
  await page.close()
  return picture
}

async function drawSocialCard() {
  const size = { width: 1200, height: 630 }
  const behind = Buffer.from(await take(CARD, { width: 1000, height: 800 })).toString('base64')
  const fonts = [400, 700].map((weight) => {
    const file = `node_modules/@fontsource/b612/files/b612-latin-${weight}-normal.woff2`
    const data = readFileSync(file).toString('base64')
    return `@font-face { font-family: B612; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}) }`
  })
  const icon = readFileSync('public/favicon.svg', 'utf8')
  const page = await browser.newPage({ viewport: size })
  await page.setContent(`
    <style>
      ${fonts.join(' ')}
      body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #050816; color: #fff; font-family: B612 }
      .sky { position: absolute; inset: 0 0 0 420px; background: url(data:image/png;base64,${behind}) center / cover }
      .shade { position: absolute; inset: 0; background: linear-gradient(90deg, #070b1f 35%, #070b1fb0 45%, #070b1f00 58%) }
      .words { position: absolute; inset: 0 auto 0 72px; width: 620px; display: flex; flex-direction: column; justify-content: center }
      .name { display: flex; align-items: center; gap: 26px; font-size: 104px; font-weight: 700; letter-spacing: -3px }
      .name svg { width: 112px; height: 112px }
      p { margin: 26px 0 0; font-size: 45px; line-height: 1.15; font-weight: 600 }
      small { margin-top: 24px; font-size: 27px; line-height: 1.4; color: #c3d3ee; max-width: 500px }
      b { margin-top: 34px; font-size: 25px; font-weight: 600; color: #74d4ff }
    </style>
    <div class="sky"></div><div class="shade"></div>
    <div class="words">
      <div class="name">${icon}Gazer</div>
      <p>See everything overhead</p>
      <small>A free, live 3D map of satellites, planets, stars and constellations</small>
      <b>gazer.adrianeyre.co.uk</b>
    </div>`)
  await page.evaluate('document.fonts.ready.then(() => true)')
  writeFileSync('public/social-card.png', await page.screenshot())
  await page.close()
}

const only = process.argv.slice(2)
const isWanted = (file: string) => only.length === 0 || only.includes(file)
// A few at a time, because each draws in 3D.
const waiting = SHOTS.filter(({ file }) => isWanted(file))
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let shot = waiting.shift(); shot; shot = waiting.shift()) {
      writeFileSync(`${IMAGES}/${shot.file}.webp`, await toWebp(await take(shot)))
    }
  }),
)
if (isWanted('phones')) writeFileSync(`${IMAGES}/phones.webp`, await toWebp(await drawPhones()))
if (isWanted('card')) await drawSocialCard()
if (only.includes(POSTER.file)) {
  const picture = await take(POSTER, { width: 960, height: 580 })
  writeFileSync(`src/data/cameras/${POSTER.file}.webp`, await toWebp(picture))
}
await browser.close()
