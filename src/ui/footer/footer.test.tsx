import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import CHANGELOG from '../../../CHANGELOG.md?raw'
import { version } from '../../../package.json'
import { KEPT } from '../../text/policies.ts'
import { ChangelogDialog } from './ChangelogDialog.tsx'
import { Footer } from './Footer.tsx'
import { readChangelog } from './read-changelog.ts'

const SOURCES = import.meta.glob<string>(['../../**/*.{ts,tsx}', '!../../**/*.test.{ts,tsx}'], {
  query: '?raw',
  import: 'default',
  eager: true,
})

test('the design leads to the code, in a new tab', () => {
  render(<Footer />)
  const link = screen.getByRole('link', { name: /^Website design/ })
  expect(link).toHaveAttribute('href', 'https://github.com/adrianeyre/gazer')
  expect(link).toHaveAttribute('target', '_blank')
})

test('the version is the one in package.json', () => {
  render(<Footer />)
  expect(screen.getByRole('button', { name: new RegExp(`^Version: ${version}`) })).toBeVisible()
})

test.each([
  [/^Version/, 'What has changed'],
  ['Privacy Policy', 'Privacy Policy'],
  ['Terms and Conditions', 'Terms and Conditions'],
  ['Cookie Policy', 'Cookie Policy'],
  ['Accessibility', 'Accessibility'],
])('%s opens a dialog, which either button closes', async (button, title) => {
  render(<Footer />)
  for (const close of ['Close', 'Close dialog']) {
    await userEvent.click(screen.getByRole('button', { name: button }))
    const dialog = screen.getByRole('dialog', { name: title })
    expect(within(dialog).getByRole('heading', { level: 2, name: title })).toHaveFocus()
    await userEvent.click(within(dialog).getByRole('button', { name: close }))
    expect(screen.queryByRole('dialog')).toBeNull()
  }
})

test('the cookie policy lists everything that the code keeps, and nothing else', () => {
  const code = Object.entries(SOURCES)
    .filter(([file]) => !file.includes('/text/'))
    .map(([, words]) => words)
    .join('\n')
  const keys = new Set([...code.matchAll(/'(gazer:[a-z-]+)'/g)].map(([, key]) => key))
  expect(keys).toEqual(new Set(Object.keys(KEPT.localStorage)))
  expect(code).not.toMatch(/document\.cookie|sessionStorage/)
  const databases = [...code.matchAll(/DATABASE = '(\w+)'/g)].map(([, name]) => name)
  expect(databases).toEqual(Object.keys(KEPT.indexedDb))
})

test('the policies say what YouTube asks of a site with its player', async () => {
  render(<Footer />)
  await userEvent.click(screen.getByRole('button', { name: 'Terms and Conditions' }))
  expect(screen.getByRole('link', { name: /YouTube’s Terms of Service/ })).toHaveAttribute(
    'href',
    'https://www.youtube.com/t/terms',
  )
  await userEvent.click(screen.getByRole('button', { name: 'Close' }))
  await userEvent.click(screen.getByRole('button', { name: 'Cookie Policy' }))
  const cookies = screen.getByRole('dialog', { name: 'Cookie Policy' })
  expect(cookies).toHaveTextContent(/Once you press play, YouTube stores data on this device/)
  expect(cookies).toHaveTextContent(/clear the data for youtube-nocookie\.com/)
})

describe('the changelog', () => {
  test('is the whole of CHANGELOG.md', () => {
    render(<ChangelogDialog onClose={() => {}} />)
    const said = screen.getByRole('dialog').textContent
    const [, ...lines] = CHANGELOG.split('\n').filter((line) => line.trim() !== '')
    for (const line of lines) {
      const plain = line
        .replace(/^(#+|[-*]) /, '')
        .replaceAll(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replaceAll(/\*\*|`/g, '')
      expect(said).toContain(plain)
    }
  })

  test('reads what semantic-release writes', () => {
    const blocks = readChangelog(
      [
        '# Changelog',
        '',
        '## [1.1.0](https://example.com/compare) (2027-01-02)',
        '',
        '### Features',
        '',
        '* **sky:** show `more` stars ([abc1234](https://example.com/abc)), closes [#1](https://example.com/1)',
        '* second',
      ].join('\n'),
    )
    expect(blocks).toEqual([
      {
        kind: 'version',
        pieces: [{ text: '1.1.0', url: 'https://example.com/compare' }, { text: ' (2027-01-02)' }],
      },
      { kind: 'heading', pieces: [{ text: 'Features' }] },
      {
        kind: 'list',
        items: [
          [
            { text: 'sky:', look: 'strong' },
            { text: ' show ' },
            { text: 'more', look: 'code' },
            { text: ' stars (' },
            { text: 'abc1234', url: 'https://example.com/abc' },
            { text: '), closes ' },
            { text: '#1', url: 'https://example.com/1' },
          ],
          [{ text: 'second' }],
        ],
      },
    ])
  })

  test('never turns words into a link that runs something, or into HTML', () => {
    const [block] = readChangelog('[here](javascript:alert(1)) <b>bold</b>')
    expect(block).toEqual({
      kind: 'paragraph',
      pieces: [{ text: '[here](javascript:alert(1)) <b>bold</b>' }],
    })
  })
})
