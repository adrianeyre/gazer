import { readFileSync } from 'node:fs'
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { PerspectiveCamera } from 'three'
import type { Position } from '../src/astro/place.ts'
import { makeLandMap } from '../src/data/landmarks/land-map.ts'
import { COUNTRIES } from '../src/data/landmarks/landmarks.ts'
import { unpackShapes } from '../src/data/landmarks/shape-format.ts'
import {
  behindEarthFrom,
  pixelsPerUnit,
  placeToGlobe,
  pointGlobeCamera,
  type GlobeLook,
} from '../src/scene/globe/globe-space.ts'
import { vectorToScreen } from '../src/scene/scene-space.ts'
import { expectAccessible, NO_TROUBLE, open, prepare } from './site.ts'

const { shapes } = makeLandMap(
  unpackShapes(Uint8Array.from(readFileSync('src/data/landmarks/shapes.bin')).buffer),
)

/** With every chance the same, a round always has the same questions, and starts over this place. */
const CHANCE = 0.5
const START: GlobeLook = { latitude: 5, longitude: 0, altitude: 2.4 }

/** Opens the globe for someone who has been here before, without a tour. */
async function openGlobe(
  context: BrowserContext,
  page?: Page,
  { isTimeFixed = true } = {},
): Promise<Page> {
  await context.addInitScript(`
    Math.random = () => ${CHANCE}
    if (location.protocol === 'http:') {
      localStorage.setItem('gazer:tour', 'done')
      localStorage.setItem('gazer:place', '{"name":"Greenwich","latitude":51.4779,"longitude":0,"heightKm":0}')
      // The globe then jumps, so that nothing has to wait for it.
      localStorage.setItem('gazer:settings', '{"reducedMotion":true}')
    }
  `)
  const opened = isTimeFixed ? await open(context, '/', page) : (page ?? (await context.newPage()))
  if (!isTimeFixed) await opened.goto('/')
  await opened.getByText('Globe', { exact: true }).click()
  await expect(opened.getByRole('application', { name: /^Globe/ })).toBeVisible()
  return opened
}

async function start(page: Page, kind: string) {
  await page.getByRole('button', { name: 'Quiz' }).click()
  await page.getByRole('radio', { name: kind }).check()
  await page.getByRole('button', { name: 'Start' }).click()
  await expect(page.getByText(/^Question 1 of 10/)).toBeVisible()
}

/** The Country that is asked about. */
async function askedAbout(page: Page) {
  const question = await page.getByText(/^Where is .*\?$/).textContent()
  const name = question?.replace(/^Where is (the )?/, '').replace('?', '')
  const country = COUNTRIES.find((one) => one.name.replace('The ', '') === name)
  const shape = country && shapes.get(country.id)
  if (!shape) throw new Error(`No Country for: ${question}`)
  return { name: country.name, at: shape.label }
}

async function sizeOfGlobe(page: Page) {
  const box = await page.getByRole('application').boundingBox()
  if (!box) throw new Error('No globe')
  return box
}

/** Where a place is on the screen, or null if it is not in sight. */
function onScreen(at: Position, look: GlobeLook, size: { width: number; height: number }) {
  const camera = new PerspectiveCamera()
  pointGlobeCamera(camera, look, size)
  const point = placeToGlobe({ ...at, heightKm: 0 })
  return behindEarthFrom(camera.position)(point) ? null : vectorToScreen(point, camera, size)
}

test.describe('by touch, on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('“Find it” is answered with a tap, and not by dragging, zooming or the sea', async ({
    page,
    context,
  }) => {
    const trouble = await prepare(context)
    await openGlobe(context, page)
    await start(page, 'Find it')
    const globe = await sizeOfGlobe(page)
    const tap = async (at: Position) => {
      const point = onScreen(at, START, globe)
      if (!point) throw new Error('Not in sight')
      await page.touchscreen.tap(globe.x + point.x, globe.y + point.y)
    }
    const { name } = await askedAbout(page)

    // There and back, over land, and in and out.
    await page.mouse.move(globe.x + 150, globe.y + 300)
    await page.mouse.down()
    await page.mouse.move(globe.x + 230, globe.y + 300, { steps: 4 })
    await page.mouse.move(globe.x + 150, globe.y + 300, { steps: 4 })
    await page.mouse.up()
    await page.getByRole('button', { name: 'Zoom in' }).click()
    await page.getByRole('button', { name: 'Zoom out' }).click()
    await expect(page.getByText(/another try/)).toHaveCount(0)
    await expect(page.getByText(/^Question 1 of 10 · 0 right/)).toBeVisible()

    // The middle of the south Atlantic, and then Western Sahara, which is a Territory.
    await tap({ latitude: -15, longitude: -15 })
    await expect(page.getByText('No country there. Have another try.')).toBeVisible()
    await tap({ latitude: 24.5, longitude: -13.5 })
    await expect(page.getByText(/^That is Western Sahara, .*another try\.$/)).toBeVisible()
    await expect(page.getByText(/^Question 1 of 10 · 0 right/)).toBeVisible()

    // The Democratic Republic of the Congo is in sight, and is not the answer.
    await tap({ latitude: -3, longitude: 23 })
    await expect(page.getByText(/^Not quite\. That is the DR Congo\. Here is/)).toContainText(name)
    await expectAccessible(page)
    await page.getByRole('button', { name: 'Next question' }).click()
    await expect(page.getByText(/^Question 2 of 10 · 0 right/)).toBeVisible()

    // The quiz leaves most of the screen to the globe.
    const quiz = await page.locator('[data-quiz]').boundingBox()
    expect(quiz?.height).toBeLessThan(844 * 0.45)
    expect(trouble).toEqual(NO_TROUBLE)
  })
})

test('“Find it” is answered with a keyboard, and the round goes on', async ({ page, context }) => {
  const trouble = await prepare(context)
  await openGlobe(context, page)
  await start(page, 'Find it')
  await expect(page.getByRole('application', { name: /^Globe/ })).toBeFocused()
  const { name, at } = await askedAbout(page)
  const size = await sizeOfGlobe(page)

  // Nearer, so that each press of an arrow key is a smaller turn.
  const look = { ...START }
  for (let press = 0; press < 6; press += 1) {
    await page.keyboard.press('+')
    look.altitude /= 1.25
  }
  // As far as the site moves with each press.
  const step = ((size.height / 12 / pixelsPerUnit(look.altitude, size)) * 180) / Math.PI
  for (let press = 0; press < 80; press += 1) {
    const north = at.latitude - look.latitude
    const wide = Math.max(0.2, Math.cos((look.latitude * Math.PI) / 180))
    const east = ((at.longitude - look.longitude + 540) % 360) - 180
    if (Math.abs(north) > step / 2) {
      await page.keyboard.press(north > 0 ? 'ArrowUp' : 'ArrowDown')
      look.latitude += Math.sign(north) * step
    } else if (Math.abs(east) > step / wide / 2) {
      await page.keyboard.press(east > 0 ? 'ArrowRight' : 'ArrowLeft')
      look.longitude += (Math.sign(east) * step) / wide
    } else break
  }
  await page.keyboard.press('Enter')
  await expect(page.getByText('Right!'), `${name} should be in the middle`).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next question' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByText(/^Question 2 of 10 · 1 right/)).toBeVisible()
  await expect(page.getByRole('application', { name: /^Globe/ })).toBeFocused()
  expect(trouble).toEqual(NO_TROUBLE)
})

/** The names of the files that are kept for use offline. */
const listKept = (page: Page): Promise<string> =>
  page.evaluate(`caches.open('gazer-assets')
    .then((cache) => cache.keys())
    .then((kept) => kept.map(({ url }) => url.split('/').at(-1)).join(' '))`)

async function expectKept(page: Page, beginnings: readonly string[]) {
  for (const beginning of beginnings) {
    await expect
      .poll(
        async () => (await listKept(page)).split(' ').some((name) => name.startsWith(beginning)),
        // Everything that each visit needs is kept first, which takes a while on a busy computer.
        { message: `${beginning} should be kept`, timeout: 30_000 },
      )
      .toBe(true)
  }
}

test('after one visit, the borders, the facts and the quiz work without a connection', async ({
  page,
  context,
}) => {
  const trouble = await prepare(context)
  // A fixed clock hides what the browser has downloaded from the site.
  await openGlobe(context, page, { isTimeFixed: false })
  await start(page, 'Name it')
  await expect(page.locator('[data-quiz] li button')).toHaveCount(4)
  // What was loaded before there was anything to keep it.
  await expectKept(page, ['shapes-', 'facts-', 'coastlines-', 'earth-day', 'earth-night'])
  // The quiz has no use for the list of Cities, which is large.
  expect(await listKept(page)).not.toContain('cities-')
  await page.close()

  await context.setOffline(true)
  const offline = await openGlobe(context)
  await start(offline, 'Name it')
  await expect(offline.getByText(/couldn’t be loaded/)).toHaveCount(0)
  // One of the four is right. Either way, there is something about the Country or a mark.
  await offline.locator('[data-quiz] li button').first().click()
  await expect(offline.getByText('Right answer')).toBeVisible()
  await offline.getByRole('button', { name: 'Next question' }).click()
  await expect(offline.getByText(/^Question 2 of 10/)).toBeVisible()
  expect(trouble).toEqual(NO_TROUBLE)
})

/** Opens a City, a Country with its flag and a continent with its story, from the list of Landmarks. */
async function lookAround(tab: Page) {
  const inList = (name: RegExp) =>
    tab.getByRole('dialog', { name: 'Landmarks' }).getByRole('button', { name }).first()
  const card = (name: string) => tab.getByRole('region', { name, exact: true })

  await tab.getByRole('button', { name: 'Menu', exact: true }).click()
  await tab.getByRole('button', { name: 'Landmarks', exact: true }).click()
  await inList(/^Europe/).click()
  await inList(/^France/).click()
  await inList(/^Paris Capital/).click()
  await card('Paris').getByRole('button', { name: 'France' }).click()
  await expect(card('France')).toBeVisible()
  await expect
    .poll(() => tab.evaluate(`document.querySelector('img[src*="flag-fr"]')?.naturalWidth > 0`), {
      timeout: 30_000,
    })
    .toBe(true)
  await tab.keyboard.press('Escape')
  await expect(card('France')).toBeHidden()

  // The list is there again, as it was.
  await expect(inList(/^About France/)).toBeVisible()
  await inList(/^Antarctica/).click()
  await inList(/^About Antarctica/).click()
  await expect(card('Antarctica')).toContainText('under a sheet of ice')
}

test('cards, flags, stories and Cities that were opened once work without a connection', async ({
  page,
  context,
}) => {
  test.slow()
  const trouble = await prepare(context)
  await openGlobe(context, page, { isTimeFixed: false })
  await expectKept(page, ['shapes-', 'coastlines-', 'earth-day', 'earth-night'])
  // It comes only with what needs it, such as the list of Landmarks.
  expect(await listKept(page)).not.toContain('cities-')

  await lookAround(page)
  await expectKept(page, ['cities-', 'flag-fr-', 'facts-', 'antarctica-'])
  await page.close()

  await context.setOffline(true)
  const offline = await openGlobe(context)
  await lookAround(offline)
  await expect(offline.getByText(/couldn’t be loaded/)).toHaveCount(0)
  expect(trouble).toEqual(NO_TROUBLE)
})

test('a whole round ends with a score, and with cards about what was missed', async ({
  page,
  context,
}) => {
  // Ten questions, each with a turn of the globe, are slow without a graphics card.
  test.slow()
  const trouble = await prepare(context)
  await openGlobe(context, page)
  // The names of continents, which must not be there to be read during a round.
  const names = page.locator('[data-landmark]').filter({ visible: true })
  await expect(names.first()).toBeVisible()
  await start(page, 'Name it')
  await expect(names).toHaveCount(0)
  await expectAccessible(page)
  const quiz = page.locator('[data-quiz]')
  for (let question = 1; question <= 10; question += 1) {
    await expect(quiz.getByText(new RegExp(`^Question ${question} of 10`))).toBeVisible()
    // The right answer is in the same place each time, so one of the two is wrong.
    const options = quiz.locator('li button')
    await (question % 2 ? options.first() : options.last()).click()
    await quiz.getByRole('button', { name: /^Next question|^See your score/ }).click()
  }
  await expect(quiz.getByText(/^You got \d+ of 10 right/)).toBeVisible()
  await expect(names.first()).toBeVisible()
  await expectAccessible(page)

  const missed = quiz.locator('li button').first()
  const name = (await missed.textContent()) ?? ''
  await missed.click()
  const card = page.getByRole('region', { name, exact: true })
  await expect(card).toBeVisible()
  await expect(quiz).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(card).toBeHidden()
  await expect(missed).toBeFocused()
  await page.getByRole('button', { name: 'Choose another quiz' }).click()
  await expect(page.getByRole('radio', { name: 'Name it' })).toBeChecked()
  await expectAccessible(page)
  expect(trouble).toEqual(NO_TROUBLE)
})
