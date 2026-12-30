import { expect, test } from '@playwright/test'
import { PUBLIC_SITE } from '../src/data/public-site.ts'
import { NO_TROUBLE, open, prepare } from './site.ts'

/** The build that is deployed, which leaves out what Gazer has no permission for yet. */
test('the public site leaves out planes until they are switched on, and works offline and from links', async ({
  page,
  context,
}) => {
  test.skip(PUBLIC_SITE.hasPlanes, 'Planes are on, so the other tests cover this')
  const asked = new Set<string>()
  context.on('request', (request) => asked.add(new URL(request.url()).hostname))
  const trouble = await prepare(context)
  await open(context, '/#v=1&view=sky&time=live&object=body:Saturn', page)
  await expect(page.getByText(/nothing about it is sent anywhere/)).toBeVisible()
  await page.getByRole('button', { name: 'Use my location' }).click()
  await page.getByRole('button', { name: 'Skip the tour' }).click()

  await expect(page.getByRole('region', { name: 'Saturn' })).toBeVisible()
  await page.getByRole('button', { name: /No live planes yet/ }).click()
  await expect(page.getByRole('region', { name: 'Status' })).toContainText('CelesTrak')
  await expect(page.getByRole('region', { name: 'Status' })).not.toContainText('AvioADSB')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Menu', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: /^Satellites/ })).toHaveAccessibleName(/overhead/)
  await expect(page.getByRole('checkbox', { name: /^Planes/ })).toHaveCount(0)

  await page.evaluate('navigator.serviceWorker.ready.then(() => true)')
  await page.close()
  await context.setOffline(true)
  const offline = await open(context)
  await expect(offline.getByRole('button', { name: /^Status: Offline$/ })).toBeVisible()
  await expect(offline.getByRole('application', { name: /^Sky/ })).toBeVisible()
  await offline.getByRole('button', { name: 'Menu', exact: true }).click()
  await offline.getByRole('button', { name: 'Credits and licences' }).click()
  const notices = context.waitForEvent('page')
  await offline.getByRole('link', { name: 'Open-source notices' }).click()
  await expect((await notices).getByText(/satellite\.js/)).toBeVisible()

  expect([...asked].toSorted()).toEqual(['celestrak.org', 'localhost'])
  expect(trouble).toEqual(NO_TROUBLE)
})
