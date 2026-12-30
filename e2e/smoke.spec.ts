import { expect, test, type Locator } from '@playwright/test'
import { expectAccessible, NO_TROUBLE, open, prepare, SETTLED } from './site.ts'

test('loads the sky, opens a card, scrubs time, shows the globe and the solar system, lists passes and loads every satellite', async ({
  page,
  context,
}) => {
  const maps: string[] = []
  page.on('request', (request) => {
    if (/earth-|coastlines/.test(request.url())) maps.push(request.url())
  })
  const catalogues: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('GROUP=active')) catalogues.push(request.url())
  })
  const lookups: string[] = []
  page.on('request', (request) => {
    if (request.url().includes('adsbdb')) lookups.push(request.url())
  })
  const trouble = await prepare(context)
  await open(context, '/', page)

  // The tour opens on a first visit, and its first step sets the place.
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Skip the tour' }).click()
  await expect(page.getByRole('button', { name: /1 plane overhead/ })).toBeVisible()

  // Nobody has picked out the plane yet.
  expect(lookups).toEqual([])
  const sky = page.getByRole('application', { name: /^Sky/ })
  const box = await sky.boundingBox()
  if (!box) throw new Error('The sky is not on the screen')
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
  const card = page.getByRole('region', { name: 'TEST123' })
  await expect(card).toContainText('A320')
  await expect(card).toContainText('Test Air')
  await expect(card).toContainText('London (LHR) to Doha (DOH)')
  await expect(card).toContainText('10,100 m')
  // It opens close up, with a model of its type.
  await expect(page.getByRole('application', { name: /^TEST123, close up/ })).toBeVisible()
  await expect(card).toContainText('A 3D model of this type of plane')
  await page.getByRole('button', { name: 'Back to the sky' }).click()
  await expect(sky).toBeVisible()

  await page.getByRole('button', { name: /^Change time/ }).click()
  await page.getByRole('slider', { name: 'Time of day' }).fill('60')
  await expect(page.getByRole('button', { name: /Scrubbed Tue 29 Dec 2026, 01:00/ })).toBeVisible()
  await expect(card).toContainText('Planes are live only')
  await page.getByRole('button', { name: 'Back to live' }).click()
  await expect(card).toContainText('10,100 m')

  // The maps of the Earth load only once the globe opens.
  expect(maps).toEqual([])
  await page.getByText('Globe', { exact: true }).click()
  await expect(page.getByRole('application', { name: /^Globe/ })).toBeVisible()
  await expect(card).toContainText('10,100 m')
  await expect.poll(() => maps.length).toBe(3)
  // The source allows one request in 10 seconds.
  await page.clock.fastForward(11_000)
  await expect(page.getByRole('button', { name: /1 plane in range/ })).toBeVisible()
  await page.getByText('Sky', { exact: true }).click()
  await expect(page.getByRole('application', { name: /^Sky/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /1 plane overhead/ })).toBeVisible()

  // The controls for time are still open, and cover the ones for the scale.
  await page.getByRole('button', { name: /^Change time/ }).click()
  await page.getByText('Planets', { exact: true }).click()
  await expect(page.getByRole('application', { name: /^Solar system/ })).toBeVisible()
  await expect(page.getByText('Sizes and distances are not real.')).toBeVisible()
  await page.getByText('To scale', { exact: true }).click()
  await expect(page.getByText(/^Real sizes and distances/)).toBeVisible()
  await page.getByRole('button', { name: 'Go to', exact: true }).click()
  await page.getByRole('button', { name: 'Neptune', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Neptune' })).toContainText('million km')
  await page.getByText('Sky', { exact: true }).click()

  // Skyfield has the ISS come out of the Earth's shadow at 05:41:32, in the south.
  await page.getByRole('button', { name: 'Visible Passes' }).click()
  await page.getByRole('checkbox', { name: /Only space stations/ }).check()
  const download = page.waitForEvent('download')
  await page
    .getByRole('button', { name: /^Add to calendar/ })
    .first()
    .click()
  expect((await download).suggestedFilename()).toBe('iss-2026-12-30.ics')
  await page.getByRole('button', { name: /^ISS should be visible tomorrow at 05:42/ }).click()
  await expect(page.getByRole('button', { name: /Scrubbed Wed 30 Dec 2026, 05:41/ })).toBeVisible()
  const issCard = page.getByRole('region', { name: 'ISS', exact: true })
  await expect(issCard).toContainText('Overhead, and should be visible.')
  await expect(issCard).toContainText('Should be visible tomorrow at 05:42')
  // The card has one too, because the ISS has an Onboard Camera, and cameras only show now.
  await issCard.getByRole('button', { name: 'Back to live' }).click()
  await page.getByRole('button', { name: 'Close', exact: true }).click()

  // The full catalogue loads only once someone has seen its size and asks for it.
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  const catalogue = page.getByRole('checkbox', { name: /^Full catalogue/ })
  const starlink = page.getByRole('checkbox', { name: /^Starlink/ })
  await expect(catalogue).toHaveAccessibleName(/2\.6 MB download/)
  await expect(starlink).toHaveAccessibleName(/\b0 overhead/)
  expect(catalogues).toEqual([])
  await catalogue.check()
  await expect(catalogue).toHaveAccessibleName(/10,\d{3} loaded/)
  await expect(starlink).toHaveAccessibleName(/[1-9][\d,]* overhead/)
  await catalogue.uncheck()
  await expect(starlink).toHaveAccessibleName(/\b0 overhead/)
  expect(catalogues).toHaveLength(1)

  // Once, however often the card has been drawn.
  expect(lookups).toEqual(['https://api.adsbdb.com/v0/callsign/TEST123'])
  expect(trouble).toEqual(NO_TROUBLE)
})

test('takes a closer look, spots a plane, changes units, follows a shared link and works offline', async ({
  page,
  context,
}) => {
  // Three close-ups are slow without a graphics card.
  test.slow()
  /** The close-up pictures and models, without what the build adds to their names. */
  const closeUps = new Set<string>()
  context.on('request', (request) => {
    const [, name] =
      /\/([\w-]+-[248]k(?=.{9}\.webp)|(?:iss(?:-large)?|a320)(?=.{9}\.glb))-[\w-]{8}\.\w+$/.exec(
        request.url(),
      ) ?? []
    if (name !== undefined) closeUps.add(name)
  })
  const trouble = await prepare(context)
  await open(context, '/', page)
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Next' }).click()
  await page.getByRole('button', { name: 'Start looking' }).click()

  // Spot the plane in the middle of the view. Its model loads only now.
  expect([...closeUps]).toEqual([])
  await expect(page.getByRole('button', { name: /1 plane overhead/ })).toBeVisible()
  await page.getByRole('application', { name: /^Sky/ }).press('Enter')
  const plane = page.getByRole('region', { name: 'TEST123' })
  await plane.getByRole('button', { name: 'I spotted it' }).click()
  await expect(plane).toContainText('You earned a Badge: First flight!')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Spotted Log' }).click()
  await expect(page.getByRole('dialog', { name: 'Spotted Log' })).toContainText('A320, TEST123')
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()

  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByText('Imperial', { exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Close', exact: true }).click()
  await expect(plane).toContainText('33,000 ft')

  // Fly to Saturn and back. Its pictures load only then, a small one before a sharper one.
  await expect.poll(() => [...closeUps]).toEqual(['a320'])
  await expect(page.getByText('Loading a closer look…')).toHaveCount(0)
  await page.getByRole('button', { name: 'Back to the sky' }).click()
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('combobox', { name: 'Name or callsign' }).fill('Saturn')
  await page.getByRole('option', { name: /^Saturn/ }).click()
  await page.getByRole('button', { name: 'Fly to Saturn' }).click()
  await expect(page.getByRole('application', { name: /^Saturn, close up/ })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Did you know?' })).toBeVisible()
  await expect.poll(() => [...closeUps]).toEqual(['a320', 'saturn-2k', 'saturn-4k'])
  await expect(page.getByText(/couldn’t be loaded/)).toHaveCount(0)
  await page.getByRole('button', { name: 'Back to the sky' }).click()
  await expect(page.getByRole('application', { name: /^Sky/ })).toBeVisible()

  // The ISS has a model of its own, whose decoder is WebAssembly.
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('combobox', { name: 'Name or callsign' }).fill('ISS')
  await page.getByRole('option', { name: /^ISS/ }).first().click()
  await page.getByRole('button', { name: 'Fly to the ISS' }).click()
  await expect(page.getByRole('application', { name: /^ISS, close up/ })).toBeVisible()
  // It is the largest model, and the page hardly answers while a CI machine draws it in software.
  await expect(page.getByText('Loading a closer look…')).toHaveCount(0, { timeout: 60_000 })
  await expect(page.getByText(/couldn’t be loaded/)).toHaveCount(0)
  expect([...closeUps].filter((name) => name.startsWith('iss'))).toHaveLength(1)
  await page.getByRole('button', { name: 'Back to the sky' }).click()
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('combobox', { name: 'Name or callsign' }).fill('Saturn')
  await page.getByRole('option', { name: /^Saturn/ }).click()

  // Someone else opens a link to it, at a time when it is not Overhead for them.
  await page.getByRole('button', { name: /^Change time/ }).click()
  await page.getByRole('slider', { name: 'Time of day' }).fill('480')
  await page.getByRole('button', { name: /^Change time/ }).click()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Share this view' }).click()
  const link = await page.getByRole('textbox', { name: 'Link' }).inputValue()
  expect(link).toMatch(/#v=1&view=sky&time=\d+&object=body:Saturn$/)
  const theirs = await open(context, link)
  await expect(theirs.getByRole('region', { name: 'Saturn' })).toBeVisible()
  await expect(theirs.getByText(/^Saturn isn’t overhead where you are/)).toBeVisible()
  await expect(
    theirs.getByRole('button', { name: /Scrubbed Tue 29 Dec 2026, 08:00/ }),
  ).toBeVisible()
  await theirs.close()

  // After one visit, all but the planes work without a connection.
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)')
  await page.close()
  await context.setOffline(true)
  const offline = await open(context)
  await expect(
    offline.getByRole('button', { name: /Offline: planes need a connection/ }),
  ).toBeVisible()
  await expect(offline.getByRole('application', { name: /^Sky/ })).toBeVisible()
  await offline.getByRole('button', { name: 'Search' }).click()
  await offline.getByRole('combobox', { name: 'Name or callsign' }).fill('ISS')
  await offline.getByRole('option', { name: /^ISS/ }).first().click()
  await expect(offline.getByRole('region', { name: 'ISS', exact: true })).toContainText('miles/s')

  expect(trouble).toEqual(NO_TROUBLE)
})

test('lists the sky as text, meets WCAG AA and carries on without a picture', async ({
  page,
  context,
}) => {
  const trouble = await prepare(context)
  await open(context, '/', page)
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Skip the tour' }).click()
  await expect(page.getByRole('button', { name: /1 plane overhead/ })).toBeVisible()
  await expectAccessible(page)

  // With nothing but a keyboard.
  const menu = page.getByRole('button', { name: 'Menu', exact: true })
  await menu.press('Enter')
  await expectAccessible(page)
  for (const name of ['Move and resize', 'Close dialog']) {
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name })).toBeFocused()
  }
  // What scrolls, and then the first thing in it.
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'What’s overhead' })).toBeFocused()
  await page.keyboard.press('Enter')
  const list = page.getByRole('dialog', { name: 'What’s overhead' })
  await expect(list.getByRole('button', { name: /^TEST123 20° up in the north/ })).toBeVisible()
  await expectAccessible(page)
  await list.getByRole('button', { name: /^Saturn/ }).press('Enter')
  await expect(page.getByRole('region', { name: 'Saturn' })).toBeFocused()
  await expectAccessible(page)
  await page.keyboard.press('Escape')
  await expect(menu).toBeFocused()

  for (const name of ['About Gazer', 'Credits and licences']) {
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    await page.getByRole('dialog').getByRole('button', { name }).click()
    await expect(page.getByRole('dialog', { name })).toBeVisible()
    await expectAccessible(page)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }

  // Text twice as large on a phone is the same as half the width.
  const size = page.viewportSize() ?? { width: 1280, height: 720 }
  await page.setViewportSize({ width: 195, height: 422 })
  // The footer scrolls sideways at this size, so not all of it shows at once.
  await expect(page.getByRole('contentinfo')).toBeInViewport({ ratio: 1 })
  for (const button of await page.locator('button:visible:not(footer *)').all()) {
    await expect(button).toBeInViewport({ ratio: 1 })
  }
  for (const view of ['Sky', 'Globe', 'Planets']) {
    await expect(page.getByText(view, { exact: true })).toBeInViewport({ ratio: 1 })
  }
  await page.setViewportSize(size)

  // The red theme has colours of its own.
  await menu.click()
  const isRed = page.getByRole('checkbox', { name: 'Red night theme' })
  await isRed.press(' ')
  await expect(isRed).toBeChecked()
  await expectAccessible(page)
  await isRed.press(' ')
  await expect(isRed).not.toBeChecked()
  await page.keyboard.press('Escape')

  // A browser may take the graphics card away, and give it back.
  await page.evaluate(`
    globalThis.lose = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context')
    lose.loseContext()
  `)
  await expect(page.getByRole('heading', { name: 'The picture has stopped' })).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('combobox', { name: 'Name or callsign' }).fill('Saturn')
  await page.getByRole('option', { name: /^Saturn/ }).click()
  await expect(page.getByRole('region', { name: 'Saturn' })).toContainText('million km')
  await page.evaluate('lose.restoreContext()')
  await expect(page.getByRole('heading', { name: 'The picture has stopped' })).toHaveCount(0)
  await expect(page.getByRole('application', { name: /^Sky/ })).toBeVisible()

  expect(trouble).toEqual(NO_TROUBLE)
})

/** Where something is, once it has finished moving there by itself. */
async function boxOf(item: Locator) {
  await expect(item).toBeVisible()
  await item.page().evaluate(SETTLED)
  const box = await item.boundingBox()
  if (!box) throw new Error('It is not on the screen')
  return box
}

test('windows can be moved and resized, constellations fill the screen, and zooming goes from view to view', async ({
  page,
  context,
}) => {
  const trouble = await prepare(context)
  await open(context, '/', page)
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Skip the tour' }).click()

  const drag = async (from: { x: number; y: number }, right: number, down: number) => {
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(from.x + right, from.y + down, { steps: 5 })
    await page.mouse.up()
  }

  // A window is dragged by its title and resized by its corner, and opens there after a reload.
  const settings = page.getByRole('dialog', { name: 'Menu' })
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  const before = await boxOf(settings)
  await drag({ x: before.x + 200, y: before.y + 25 }, -150, 0)
  const corner = { x: before.x - 150 + before.width - 8, y: before.y + before.height - 8 }
  await drag(corner, -200, -100)
  const after = { ...before, x: before.x - 150, width: before.width - 200 }
  await expect
    .poll(async () => await boxOf(settings))
    .toEqual({ ...after, height: before.height - 100 })
  await expectAccessible(page)
  await page.reload()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  expect(await boxOf(settings)).toEqual({ ...after, height: before.height - 100 })
  // The same without dragging.
  await settings.getByRole('button', { name: 'Move and resize' }).click()
  await expectAccessible(page)
  await settings.getByRole('button', { name: 'Put back where it was' }).click()
  expect(await boxOf(settings)).toMatchObject({ x: before.x, width: before.width })
  await page.keyboard.press('Escape')

  // Cassiopeia fills the view, and closing its card zooms back out.
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'What’s overhead' }).click()
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Cassiopeia/ })
    .click()
  const card = page.getByRole('region', { name: 'Cassiopeia' })
  await expect(card.getByRole('button', { name: 'Zoom back out' })).toBeVisible()
  await card.getByRole('button', { name: 'Close', exact: true }).click()

  // Out from the sky to the globe and the planets, and from a planet back to all of them.
  const out = page.getByRole('button', { name: 'Zoom out' })
  const pressUntil = async (view: RegExp) => {
    await expect(async () => {
      await out.click()
      await expect(page.getByRole('application', { name: view })).toBeVisible({ timeout: 250 })
    }).toPass({ intervals: [50] })
  }
  await pressUntil(/^Globe/)
  await pressUntil(/^Solar system/)
  await page.getByRole('button', { name: 'Go to', exact: true }).click()
  await page.getByRole('button', { name: 'Jupiter', exact: true }).click()
  await page.getByRole('button', { name: 'Fly to Jupiter' }).click()
  await expect(page.getByRole('application', { name: /^Jupiter, close up/ })).toBeVisible()
  await pressUntil(/^Solar system/)
  await expect(page.getByRole('region', { name: 'Jupiter' })).toHaveCount(0)

  expect(trouble).toEqual(NO_TROUBLE)
})

test('finds a City with search and in the list, looks at its sky, and opens a link to a Country', async ({
  page,
  context,
}) => {
  const cityLists: string[] = []
  const planes: URL[] = []
  context.on('request', (request) => {
    const url = new URL(request.url())
    if (url.hostname === 'avioadsb.org') planes.push(url)
  })
  context.on('response', (response) => {
    // What the offline worker hands over is not a download. What it fetches itself is.
    const isDownload = !response.fromServiceWorker()
    if (isDownload && /\/cities-[\w-]+\.txt$/.test(response.url())) cityLists.push(response.url())
  })
  const trouble = await prepare(context)
  await open(context, '/', page)
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Skip the tour' }).click()
  await expect(page.getByRole('button', { name: /1 plane overhead/ })).toBeVisible()
  expect(cityLists).toEqual([])

  // From any view, search opens the globe with the card.
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('combobox', { name: 'Name or callsign' }).fill('sao paulo')
  await page
    .getByRole('option', { name: /^São Paulo/ })
    .first()
    .click()
  const globe = page.getByRole('application', { name: /^Globe/ })
  await expect(globe).toBeVisible()
  const saoPaulo = page.getByRole('region', { name: 'São Paulo' })
  await expect(saoPaulo).toBeFocused()
  await expect(saoPaulo).toContainText('15:00, daytime')
  await expect(saoPaulo.getByRole('button', { name: 'Brazil' })).toBeVisible()
  await expectAccessible(page)
  await page.keyboard.press('Escape')

  // With nothing but a keyboard, through the list.
  await page.getByRole('button', { name: 'Menu', exact: true }).press('Enter')
  await page.getByRole('button', { name: 'Landmarks', exact: true }).press('Enter')
  const list = page.getByRole('dialog', { name: 'Landmarks' })
  await list.getByRole('button', { name: /^Europe/ }).press('Enter')
  await list.getByRole('button', { name: /^France/ }).press('Enter')
  const row = list.getByRole('button', { name: /^Paris Capital/ })
  await expect(row).toBeVisible()
  await expectAccessible(page)
  // Text twice as large on a phone is the same as half the width.
  const size = page.viewportSize() ?? { width: 1280, height: 720 }
  await page.setViewportSize({ width: 195, height: 422 })
  await expect(list.getByRole('button', { name: 'Close', exact: true })).toBeInViewport({
    ratio: 1,
  })
  const tooWide = `[...document.querySelectorAll('dialog[open], dialog[open] [role="group"]')].filter(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth).length`
  expect(await page.evaluate(tooWide)).toBe(0)
  await page.setViewportSize(size)
  await row.press('Enter')
  const paris = page.getByRole('region', { name: 'Paris' })
  await expect(paris).toBeFocused()
  await expect(paris).toContainText('Capital of')
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
  await row.press('Enter')

  // A link to its Country, which says nothing about who sent it.
  await paris.getByRole('button', { name: 'France' }).click()
  await expect(page.getByRole('region', { name: 'France' })).toBeVisible()
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await page.getByRole('button', { name: 'Share this view' }).click()
  const link = await page.getByRole('textbox', { name: 'Link' }).inputValue()
  expect(link).toMatch(/#v=1&view=globe&time=live&landmark=FR$/)
  const theirs = await open(context, link)
  await expect(theirs.getByRole('application', { name: /^Globe/ })).toBeVisible()
  await expect(theirs.getByRole('region', { name: 'France' })).toBeVisible()
  await theirs.close()
  await page.keyboard.press('Escape')

  // From a City to its sky. Only the middle of its Grid Square goes to anyone.
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('combobox', { name: 'Name or callsign' }).fill('Paris, France')
  await page
    .getByRole('option', { name: /^Paris/ })
    .first()
    .click()
  planes.length = 0
  await page.getByRole('button', { name: 'See the sky from here' }).click()
  await expect(page.getByRole('application', { name: /^Sky/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Paris/ })).toBeVisible()
  await expect(async () => {
    await page.clock.fastForward(11_000)
    expect(planes.length).toBeGreaterThan(0)
  }).toPass()
  for (const { href } of planes) expect(href).not.toMatch(/48\.85|\b2\.35/)

  expect(cityLists.filter((url, index) => cityLists.indexOf(url) !== index)).toEqual([])
  expect(trouble).toEqual(NO_TROUBLE)
})

test('picks a Country on the globe with the keyboard and with a click, and keeps its cards offline', async ({
  page,
  context,
}) => {
  const files: string[] = []
  page.on('request', (request) => {
    const [name] = /(?<=\/)(shapes|facts|flag-\w+|antarctica)(?=-[^/]*$)/.exec(request.url()) ?? []
    if (name) files.push(name)
  })
  const trouble = await prepare(context)
  // A plane, satellite or City in the middle would win.
  await context.addInitScript(
    `if (location.protocol === 'http:') localStorage.setItem('gazer:layers', '{"aircraft":false,"satellites":false,"cities":false}')`,
  )
  await open(context, '/', page)
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Skip the tour' }).click()
  // A jump, so that nothing moves while it is clicked.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(files).toEqual([])
  await page.getByText('Globe', { exact: true }).click()
  const globe = page.getByRole('application', { name: /^Globe/ })
  await expect.poll(() => files).toEqual(['shapes'])

  // From far out, the continent. Closer in, the Country.
  await globe.focus()
  await expect(async () => {
    await page.keyboard.press('Enter')
    await expect(page.getByRole('region', { name: 'Europe' })).toBeVisible({ timeout: 500 })
  }).toPass()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('region', { name: 'Europe' })).toHaveCount(0)
  await expect(globe).toBeFocused()
  await page.getByRole('button', { name: 'Go to your place' }).click()
  await globe.focus()
  for (let press = 0; press < 12; press += 1) await page.keyboard.press('+')
  const card = page.getByRole('region', { name: 'United Kingdom' })
  // The globe may not have got there yet.
  await expect(async () => {
    await page.keyboard.press('Enter')
    await expect(card).toBeVisible({ timeout: 500 })
  }).toPass()
  await expect(card).toContainText('London')
  await expect(card).toBeFocused()
  await expect(card.getByRole('img', { name: 'Flag: United Kingdom' })).toBeVisible()
  await expect(card).toContainText('18:0')
  await expectAccessible(page)

  // A neighbour, from the card.
  const link = card.getByRole('button', { name: 'Ireland' })
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Ireland' })).toContainText('Dublin')

  // Its own name on the globe is in the middle of it.
  await page.getByRole('region', { name: 'Ireland' }).getByRole('button', { name: 'Close' }).click()
  await expect(async () => {
    // The globe may still be about to jump, so each try finds the name again.
    const box = await page.locator('[data-landmark="IE"]').boundingBox()
    if (!box) throw new Error('Ireland has no name on the globe')
    await page.mouse.click(box.x + box.width / 2, box.y + box.height + 12)
    await expect(page.getByRole('region', { name: 'Ireland' })).toContainText('Dublin', {
      timeout: 2000,
    })
  }).toPass()
  await page.keyboard.press('Escape')

  // The South Pole is at the bottom.
  for (let press = 0; press < 5; press += 1) await page.keyboard.press('-')
  for (let press = 0; press < 100; press += 1) await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  const antarctica = page.getByRole('region', { name: 'Antarctica' })
  await expect(antarctica.getByRole('heading', { name: 'Learn more' })).toBeVisible()
  await expect(antarctica).toContainText('peace and science')
  await expectAccessible(page)
  expect(files.filter((name) => name === 'antarctica')).toEqual(['antarctica'])

  // It moves and resizes like the other cards.
  const measure = async () => {
    const size = await antarctica.boundingBox()
    if (!size) throw new Error('The card is not on the screen')
    return size
  }
  const before = await measure()
  await antarctica.getByRole('button', { name: 'Move and resize' }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect.poll(async () => (await measure()).x).toBeLessThan(before.x)
  const moved = await measure()
  await page.keyboard.press('Shift+ArrowLeft')
  await expect.poll(async () => (await measure()).width).toBeLessThan(moved.width)

  // What has been opened once is there without a connection, from the first visit on.
  await page.evaluate('navigator.serviceWorker.ready.then(() => true)')
  await context.setOffline(true)
  const offline = await open(context)
  await offline.getByText('Globe', { exact: true }).click()
  const globeOffline = offline.getByRole('application', { name: /^Globe/ })
  await globeOffline.focus()
  for (let press = 0; press < 100; press += 1) await offline.keyboard.press('ArrowDown')
  await expect(async () => {
    await offline.keyboard.press('Enter')
    await expect(offline.getByRole('region', { name: 'Antarctica' })).toContainText(
      'peace and science',
      { timeout: 1000 },
    )
  }).toPass({ timeout: 20_000 })
  await expect(offline.getByRole('region', { name: 'Antarctica' })).toContainText('Mount Vinson')

  expect(trouble).toEqual(NO_TROUBLE)
})

test('has a footer that opens each policy, in a dialog whose buttons stay in view', async ({
  page,
  context,
}) => {
  const trouble = await prepare(context)
  await page.emulateMedia({ colorScheme: 'light' })
  await open(context, '/', page)
  await page.getByRole('button', { name: 'Skip the tour' }).click()
  const root = page.locator('html')
  await expect(root).toHaveAttribute('data-mode', 'light')

  const footer = page.getByRole('contentinfo')
  await expect(footer.getByRole('link', { name: /^Website design/ })).toHaveAttribute(
    'href',
    'https://github.com/adrianeyre/gazer',
  )
  for (const [name, title] of [
    [/^Version: \d+\.\d+\.\d+/, 'What has changed'],
    ['Privacy Policy', 'Privacy Policy'],
    ['Terms and Conditions', 'Terms and Conditions'],
    ['Cookie Policy', 'Cookie Policy'],
    ['Accessibility', 'Accessibility'],
  ] as const) {
    const item = footer.getByRole('button', { name })
    await item.click()
    const dialog = page.getByRole('dialog', { name: title })
    await expect(dialog).toBeVisible()
    await expectAccessible(page)

    // However small the window, the top and the bottom stay, and the middle scrolls.
    await page.setViewportSize({ width: 390, height: 500 })
    const body = dialog.getByRole('group').first()
    await body.press('End')
    for (const button of ['Close dialog', 'Close']) {
      await expect(dialog.getByRole('button', { name: button, exact: true })).toBeInViewport({
        ratio: 1,
      })
    }
    await page.setViewportSize({ width: 1280, height: 720 })
    await dialog.getByRole('button', { name: 'Close dialog' }).click()
    await expect(item).toBeFocused()
  }

  expect(trouble).toEqual(NO_TROUBLE)
})

for (const mode of ['Light', 'Dark']) {
  test(`has six themes that meet WCAG AA and are remembered: ${mode}`, async ({
    page,
    context,
  }) => {
    const trouble = await prepare(context)
    await open(context, '/', page)
    await page.getByRole('button', { name: 'Skip the tour' }).click()
    await page.getByRole('button', { name: 'Menu', exact: true }).click()
    const settings = page.getByRole('dialog', { name: 'Menu' })
    await settings.getByText(mode, { exact: true }).click()
    for (const theme of ['Midnight', 'Aurora', 'Solstice', 'Mars', 'Eclipse', 'Nebula']) {
      await settings.getByText(theme, { exact: true }).click()
      await expect(settings.getByRole('radio', { name: theme })).toBeChecked()
      await expectAccessible(page)
    }
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'nebula')
    await expect(page.locator('html')).toHaveAttribute('data-mode', mode.toLowerCase())
    expect(trouble).toEqual(NO_TROUBLE)
  })
}
