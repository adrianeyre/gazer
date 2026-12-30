import { render, screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import ATTRIBUTION from '../../../docs/ATTRIBUTION.md?raw'
import { SQUARE_WIDTH_KM } from '../../data/aircraft/grid-square.ts'
import { PolicyDialog } from '../footer/PolicyDialog.tsx'
import { AboutDialog } from './AboutDialog.tsx'
import CreditsDialog from './CreditsDialog.tsx'
import { readAttribution } from './read-attribution.ts'

const close = () => {}

test('every row of the attribution file is shown, with its author, source, licence and credit', () => {
  render(<CreditsDialog onClose={close} />)
  const rows = ATTRIBUTION.split('\n').filter(
    (line) => line.startsWith('| ') && !/^\| (Name|---) /.test(line),
  )
  expect(rows.length).toBeGreaterThan(20)
  for (const row of rows) {
    const name = (row.split('|')[1] ?? '').trim()
    const heading = screen.getByRole('heading', { level: 4, name })
    const entry = heading.closest('li')
    if (!entry) throw new Error(`${name} is not in a list`)
    expect(within(entry).getAllByRole('definition').length).toBeGreaterThanOrEqual(4)
    // Every link to a source or a licence, apart from those that say where files are.
    const [, , source = '', , licence = ''] = row.split('|')
    for (const [, url = ''] of `${source} ${licence}`.matchAll(/\]\((https:[^)]+)\)/g)) {
      expect(entry.querySelector(`a[href="${url}"]`), `${name}: ${url}`).not.toBeNull()
    }
  }
  // The last three are the notices for the constellations, the font and the flags.
  expect(screen.getAllByRole('heading', { level: 4 })).toHaveLength(rows.length + 3)
})

test('AvioADSB has the credit that it asks for', () => {
  render(<CreditsDialog onClose={close} />)
  const entry = screen.getByRole('heading', { name: 'AvioADSB API' }).closest('li')
  expect(entry).toHaveTextContent('Data: AvioADSB (CC BY-NC 4.0)')
  expect(entry?.querySelector('a[href="https://avioadsb.org"]')).not.toBeNull()
  expect(
    entry?.querySelector('a[href="https://creativecommons.org/licenses/by-nc/4.0/"]'),
  ).not.toBeNull()
})

test('nothing on the page is only for whoever writes the code', () => {
  render(<CreditsDialog onClose={close} />)
  expect(screen.getByRole('dialog').textContent).not.toMatch(/`|#\d|\]\(|\bsrc\//)
})

test('a row that is not whole stops the site from being built wrongly', () => {
  expect(() => readAttribution('## Data\n\n| a |\n| - |\n| only | three | cells |\n')).toThrow(
    /six full columns/,
  )
})

test('the privacy page says what leaves the device, and who can see an IP address', () => {
  render(<PolicyDialog name="privacy" onClose={close} />)
  const page = screen.getByRole('dialog', { name: 'Privacy Policy' })
  expect(page).toHaveTextContent(/exact location never leaves your device/)
  expect(page).toHaveTextContent(/sends only a Grid Square/)
  expect(page).toHaveTextContent(/each one it asks can see your IP address/)
  const sites = within(page)
    .getAllByRole('listitem')
    .map((item) => item.textContent)
  expect(sites.map((site) => site.split(' ')[0])).toEqual([
    'GitHub',
    'AvioADSB',
    'CelesTrak',
    'adsbdb',
    'NOAA',
    'YouTube',
  ])
  expect(sites[1]).toMatch(/sent your Grid Square/)
  expect(sites[3]).toMatch(/sent the plane’s callsign/)
  expect(page).toHaveTextContent(/Nothing is asked of YouTube until you press play/)
  expect(within(page).getByRole('link', { name: /Google’s Privacy Policy/ })).toHaveAttribute(
    'href',
    'https://policies.google.com/privacy',
  )
})

test('the About page says what Gazer must not be used for', () => {
  render(<AboutDialog onClose={close} />)
  expect(screen.getByRole('dialog', { name: 'About Gazer' })).toHaveTextContent(
    /Don’t use Gazer for navigation, flight planning or anything where safety matters/,
  )
})

test('the privacy page and the code agree on the size of a Grid Square', () => {
  render(<PolicyDialog name="privacy" onClose={close} />)
  expect(screen.getByRole('dialog')).toHaveTextContent(`about ${SQUARE_WIDTH_KM} km wide`)
})
