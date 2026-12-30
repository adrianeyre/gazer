import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { expectAccessible, NO_TROUBLE, open, prepare, SETTLED } from './site.ts'

const YOUTUBE = 'www.youtube-nocookie.com'
const NOAA = 'cdn.star.nesdis.noaa.gov'

/** Opens the site in Greenwich, and lists what it asks other sites for. */
async function start(context: BrowserContext, page: Page) {
  const asked: { host: string; url: string; referer: string | undefined }[] = []
  context.on('request', (request) => {
    const { hostname, protocol } = new URL(request.url())
    if (hostname === 'localhost' || !protocol.startsWith('http')) return
    asked.push({ host: hostname, url: request.url(), referer: request.headers().referer })
  })
  const trouble = await prepare(context)
  await open(context, '/', page)
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Skip the tour' }).click()
  return { trouble, askedOf: (host: string) => asked.filter((request) => request.host === host) }
}

async function openFromMenu(page: Page, name: string) {
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Cameras', exact: true }).click()
  await page.getByRole('button', { name }).click()
}

async function boxOf(page: Page) {
  await page.evaluate(SETTLED)
  const box = await page.getByRole('dialog', { name: /camera$/ }).boundingBox()
  if (!box) throw new Error('No camera is open')
  return box
}

test('the video from the ISS asks nothing of YouTube before play, and is gone once closed', async ({
  page,
  context,
}) => {
  const { trouble, askedOf } = await start(context, page)
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('combobox', { name: 'Name or callsign' }).fill('ISS')
  await page.getByRole('option', { name: /^ISS/ }).first().click()
  const card = page.getByRole('region', { name: 'ISS', exact: true })
  const button = card.getByRole('button', { name: 'Watch its camera' })
  await button.click()
  const camera = page.getByRole('dialog', { name: 'ISS camera' })
  await expect(camera.getByRole('img', { name: /drawn by Gazer/ })).toBeVisible()
  await expectAccessible(page)
  expect(askedOf(YOUTUBE)).toEqual([])

  const player = page.locator('iframe')
  await camera.getByRole('button', { name: 'Play video' }).click()
  await expect(player).toHaveCount(1)
  await expect.poll(() => askedOf(YOUTUBE).length).toBe(1)
  // It learns which site this is, and nothing about the page.
  expect(askedOf(YOUTUBE)[0]?.referer).toBe('http://localhost:5211/')
  await camera.getByText('Looking forward', { exact: true }).click()
  await expect(player).toHaveCount(1)
  await expect.poll(() => askedOf(YOUTUBE).length).toBe(2)
  const size = await player.boundingBox()
  expect(size?.width).toBeGreaterThanOrEqual(200)
  expect(size?.height).toBeGreaterThanOrEqual(200)

  // The view behind it works, and so does the card, and it stays through a change of view.
  await page.getByText('Globe', { exact: true }).click()
  const globe = page.getByRole('application', { name: /^Globe/ })
  await expect(globe).toBeVisible()
  await globe.press('ArrowRight')
  await card.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(card).toHaveCount(0)
  await expect(player).toHaveCount(1)

  // A dialog would cover it, so it stops first.
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(player).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(camera).toContainText('another window had to cover it')
  await camera.getByRole('button', { name: 'Play video' }).click()
  await expect(player).toHaveCount(1)

  // So does a clock that moves.
  await page.getByRole('button', { name: /^Change time/ }).click()
  await page.getByRole('slider', { name: 'Time of day' }).fill('60')
  await expect(player).toHaveCount(0)
  await expect(camera).toContainText('because the clock moved')
  await camera.getByRole('button', { name: 'Back to live' }).click()
  await camera.getByRole('button', { name: 'Play video' }).click()
  await expect(player).toHaveCount(1)
  await camera.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(player).toHaveCount(0)
  expect(trouble).toEqual(NO_TROUBLE)
})

test('a camera moves, resizes and closes with the keyboard and the mouse, and never gets lost', async ({
  page,
  context,
}) => {
  const { trouble } = await start(context, page)
  await openFromMenu(page, 'Watch the ISS')
  const camera = page.getByRole('dialog', { name: 'ISS camera' })
  await expect(camera.getByRole('heading', { name: 'ISS camera' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(camera.getByRole('button', { name: 'Move and resize' })).toBeFocused()
  const before = await boxOf(page)
  await page.keyboard.press('ArrowRight')
  const moved = await boxOf(page)
  expect(moved.x).toBeGreaterThan(before.x)
  await page.keyboard.press('Shift+ArrowLeft')
  expect((await boxOf(page)).width).toBeLessThan(moved.width)
  for (let press = 0; press < 30; press += 1) {
    // oxlint-disable-next-line no-await-in-loop -- like a person, one after another
    await page.keyboard.press('Shift+ArrowUp')
  }

  // Over the player too, which would otherwise keep the mouse for itself.
  await camera.getByRole('button', { name: 'Play video' }).click()
  const player = page.locator('iframe')
  await expect(player).toBeVisible()
  expect((await player.boundingBox())?.height).toBeGreaterThanOrEqual(200)
  const small = await boxOf(page)
  await page.mouse.move(small.x + 40, small.y + 20)
  await page.mouse.down()
  await page.mouse.move(small.x + 340, small.y + 60, { steps: 8 })
  await page.mouse.up()
  expect((await boxOf(page)).x).toBe(small.x + 300)

  // The view beside it can still be dragged and zoomed.
  await expect(page.getByText('Facing north, 0 degrees')).toBeAttached()
  await page.mouse.move(1150, 300)
  await page.mouse.down()
  await page.mouse.move(950, 300, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByText('Facing north, 0 degrees')).toHaveCount(0)

  // In a smaller browser, it comes back into view.
  await page.setViewportSize({ width: 700, height: 560 })
  await expect(async () => {
    const kept = await boxOf(page)
    expect(kept.x + kept.width).toBeLessThanOrEqual(700)
    expect(kept.y + kept.height).toBeLessThanOrEqual(560)
  }).toPass({ timeout: 5000 })
  await expect(camera.getByRole('button', { name: 'Close', exact: true })).toBeInViewport({
    ratio: 1,
  })
  await page.setViewportSize({ width: 1280, height: 720 })

  await camera.getByRole('button', { name: 'Close', exact: true }).press('Escape')
  await expect(camera).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused()
  expect(trouble).toEqual(NO_TROUBLE)
})

test('pictures from GOES open from the menu, refresh, survive a failure and are not kept', async ({
  page,
  context,
}) => {
  const { trouble, askedOf } = await start(context, page)
  await openFromMenu(page, 'See GOES-19’s picture')
  const camera = page.getByRole('dialog', { name: 'GOES-19 camera' })
  const picture = camera.getByRole('img', { name: /The whole Earth from GOES-19/ })
  await expect(picture).toBeVisible()
  await expect(camera).toContainText(/Taken at 17:40 GMT/)
  await expectAccessible(page)
  const [first] = askedOf(NOAA)
  expect(first?.url).toContain('678x678')
  expect(first?.referer).toBeUndefined()

  // The next one does not come, so this one stays.
  await context.route(
    ({ hostname }) => hostname === NOAA,
    (route) => route.fulfill({ status: 404 }),
  )
  await page.clock.fastForward(10 * 60_000)
  await expect(camera).toContainText(/couldn’t get a newer picture.* will try again at 18:\d\d/)
  await expect(picture).toBeVisible()

  await openFromMenu(page, 'See GOES-18’s picture')
  await expect(camera).toHaveCount(0)
  await expect(page.getByRole('dialog', { name: 'GOES-18 camera' })).toContainText(
    'The picture couldn’t be loaded.',
  )

  // Neither the service worker nor the whole catalogue had anything to do with it.
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)')
  const kept: string[] = await page.evaluate(`
    caches.keys().then(async (names) => {
      const caches_ = await Promise.all(names.map((name) => caches.open(name)))
      const requests = await Promise.all(caches_.map((cache) => cache.keys()))
      return requests.flat().map(({ url }) => new URL(url).hostname)
    })
  `)
  expect(new Set(kept)).toEqual(new Set(['localhost']))
  expect(askedOf('celestrak.org').filter(({ url }) => url.includes('GROUP=active'))).toEqual([])
  expect(trouble.refused).toEqual([])
  expect(trouble.unexpected).toEqual([])
})

test('Kid mode has the pictures only, and the red night theme meets WCAG AA', async ({
  page,
  context,
}) => {
  const { trouble, askedOf } = await start(context, page)
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Red night theme' }).press(' ')
  await page.keyboard.press('Escape')
  await openFromMenu(page, 'Watch the ISS')
  await expect(page.getByText(/It will spoil your eyes for the dark/)).toBeVisible()
  await expectAccessible(page)

  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Kid mode' }).press(' ')
  await page.getByRole('button', { name: 'Cameras', exact: true }).click()
  const list = page.getByRole('dialog', { name: 'Cameras' })
  await expect(list.getByRole('listitem')).toHaveCount(2)
  await expect(list.getByRole('button', { name: /ISS/ })).toHaveCount(0)
  await expectAccessible(page)
  await list.getByRole('button', { name: 'See GOES-18’s picture' }).click()
  await expect(page.getByRole('dialog', { name: 'GOES-18 camera' })).toContainText('This photo is')
  await expectAccessible(page)
  expect(askedOf(YOUTUBE)).toEqual([])
  expect(trouble).toEqual(NO_TROUBLE)
})

for (const [name, viewport] of [
  ['upright', { width: 375, height: 667 }],
  ['on its side', { width: 667, height: 375 }],
] as const) {
  test(`a camera fits a phone ${name}, with the video large enough for YouTube`, async ({
    page,
    context,
  }) => {
    const { trouble } = await start(context, page)
    await page.setViewportSize(viewport)
    await openFromMenu(page, 'Watch the ISS')
    const camera = page.getByRole('dialog', { name: 'ISS camera' })
    await camera.getByRole('button', { name: 'Play video' }).click()
    const player = page.locator('iframe')
    await expect(player).toBeInViewport({ ratio: 0.99 })
    const size = await player.boundingBox()
    expect(size?.width).toBeGreaterThanOrEqual(200)
    expect(size?.height).toBeGreaterThanOrEqual(200)
    await expect(camera.getByRole('button', { name: 'Close', exact: true })).toBeInViewport({
      ratio: 1,
    })
    // Nothing at all may be in front of the player.
    const covered: string[] = await page.evaluate(`(() => {
      const { left, top, width, height } = document.querySelector('iframe').getBoundingClientRect()
      const found = []
      for (let across = 0.02; across < 1; across += 0.08) for (let down = 0.02; down < 1; down += 0.08) {
        const { tagName } = document.elementFromPoint(left + across * width, top + down * height)
        if (tagName !== 'IFRAME') found.push(tagName)
      }
      return found
    })()`)
    expect(covered).toEqual([])
    await expectAccessible(page)
    expect(trouble).toEqual(NO_TROUBLE)
  })
}
