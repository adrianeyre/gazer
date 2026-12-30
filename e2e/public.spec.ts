import { expect, test } from '@playwright/test'
import { expectAccessible, NO_TROUBLE, open, prepare } from './site.ts'

/** The build that is deployed, which has planes, and leaves out their routes until those are free to use. */
test('the public site shows planes, says once whose they are, asks for no routes, and works offline and from links', async ({
  page,
  context,
}) => {
  const asked = new Set<string>()
  context.on('request', (request) => asked.add(new URL(request.url()).hostname))
  const trouble = await prepare(context, { hasReadPlanesNotice: false })
  await open(context, '/#v=1&view=sky&time=live&object=body:Saturn', page)
  await expect(page.getByText(/To find planes, Gazer only ever sends a square/)).toBeVisible()
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Skip the tour' }).click()

  await expect(page.getByRole('region', { name: 'Saturn' })).toBeVisible()
  const notice = page.getByText(/^Live planes come from AvioADSB/)
  await expect(notice).toBeVisible()
  await expectAccessible(page)
  await page.getByRole('button', { name: 'Got it' }).click()
  await expect(notice).toHaveCount(0)

  // Picking the plane out must not ask for its route.
  await page.getByRole('button', { name: 'Search' }).click()
  await page.getByRole('combobox', { name: 'Name or callsign' }).fill('TEST123')
  await page.getByRole('option', { name: /^TEST123/ }).click()
  await expect(page.getByRole('region', { name: 'TEST123' })).toBeVisible()
  await page.getByRole('button', { name: /1 plane overhead/ }).click()
  await expect(page.getByRole('region', { name: 'Status' })).toContainText('AvioADSB')
  await expect(page.getByRole('region', { name: 'Status' })).not.toContainText('adsbdb')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: /^Satellites/ })).toHaveAccessibleName(/overhead/)
  await expect(page.getByRole('checkbox', { name: /^Planes/ })).toBeChecked()

  await page.evaluate('navigator.serviceWorker.ready.then(() => true)')
  await page.close()
  await context.setOffline(true)
  const offline = await open(context)
  await expect(
    offline.getByRole('button', { name: /Offline: planes need a connection/ }),
  ).toBeVisible()
  await expect(offline.getByRole('application', { name: /^Sky/ })).toBeVisible()
  await offline.getByRole('button', { name: 'Menu', exact: true }).click()
  await offline.getByRole('button', { name: 'Credits and licences' }).click()
  const notices = context.waitForEvent('page')
  await offline.getByRole('link', { name: 'Open-source notices' }).click()
  await expect((await notices).getByText(/satellite\.js/)).toBeVisible()

  expect([...asked].toSorted()).toEqual(['avioadsb.org', 'celestrak.org', 'localhost'])
  expect(trouble).toEqual(NO_TROUBLE)
})
