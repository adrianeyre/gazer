import { existsSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const SITE = 'https://gazer.adrianeyre.co.uk/'
const PAGE = readFileSync('index.html', 'utf8').replaceAll(/\s+/g, ' ')

const meta = (name: string) =>
  new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(PAGE)?.[1] ?? ''

/** The width and height that a PNG file gives. */
function readPngSize(file: string) {
  const png = readFileSync(file)
  return [png.readUInt32BE(16), png.readUInt32BE(20)]
}

test('the title and description fit in a search result', () => {
  const title = /<title>(.*?)<\/title>/.exec(PAGE)?.[1] ?? ''
  expect(title).toMatch(/^Gazer/)
  expect(title.length).toBeLessThanOrEqual(60)
  expect(meta('description').length).toBeGreaterThan(110)
  expect(meta('description').length).toBeLessThanOrEqual(165)
})

test('a shared link has a title, a description and a picture', () => {
  for (const kind of ['og', 'twitter']) {
    expect(meta(`${kind}:title`)).not.toBe('')
    expect(meta(`${kind}:description`)).not.toBe('')
    expect(meta(`${kind}:image`)).toBe(`${SITE}social-card.png`)
    expect(meta(`${kind}:image:alt`)).not.toBe('')
  }
  expect(meta('twitter:card')).toBe('summary_large_image')
  expect(readPngSize('public/social-card.png')).toEqual([
    Number(meta('og:image:width')),
    Number(meta('og:image:height')),
  ])
  // Some apps show no picture larger than this.
  expect(readFileSync('public/social-card.png').length).toBeLessThan(1_000_000)
})

test('nothing promises planes, which the public site may not have', () => {
  expect(PAGE).not.toMatch(/\b(air)?planes?\b|aircraft|flights?\b/i)
})

test('search engines are given one address, and the facts about the site', () => {
  expect(PAGE).toContain(`<link rel="canonical" href="${SITE}" />`)
  expect(meta('robots')).toMatch(/^index, follow/)
  expect(readFileSync('public/robots.txt', 'utf8')).toContain(`Sitemap: ${SITE}sitemap.xml`)
  expect(readFileSync('public/sitemap.xml', 'utf8')).toContain(`<loc>${SITE}</loc>`)
  const facts: unknown = JSON.parse(
    /<script type="application\/ld\+json">(.*?)<\/script>/.exec(PAGE)?.[1] ?? '',
  )
  expect(facts).toMatchObject({
    '@context': 'https://schema.org',
    '@graph': [{ '@type': 'WebSite' }, { '@type': 'WebApplication', url: SITE }],
  })
})

test('there is something to read before the site has loaded, or without JavaScript', () => {
  const root = /<div id="root">(.*)<\/div> <script type="module"/.exec(PAGE)?.[1] ?? ''
  expect(root.match(/<h1/g)).toHaveLength(1)
  expect(root).toContain('<noscript>')
})

test('every icon is there, at the size that it is said to be', () => {
  const icons = [
    ...readFileSync('vite.config.ts', 'utf8').matchAll(/src: '\/(\S+\.png)',\s+sizes: '(\d+)x/g),
  ]
  expect(icons).toHaveLength(5)
  for (const [, file = '', size] of icons) {
    expect(readPngSize(`public/${file}`)).toEqual([Number(size), Number(size)])
  }
  expect(readPngSize('public/apple-touch-icon.png')).toEqual([180, 180])
  for (const [, file = ''] of PAGE.matchAll(/<link rel="[a-z-]*icon"[^>]*href="\/([^"]+)"/g)) {
    expect(existsSync(`public/${file}`)).toBe(true)
  }
})
