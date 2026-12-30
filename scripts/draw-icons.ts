import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { makeIconFile } from './icon-file.ts'

/**
 * Draws the app's icons, at the sizes that phones, computers and browsers ask for. `icon.svg` is the
 * whole picture. `favicon.svg` is simpler, to stay clear when it is tiny, and `icon-monochrome.svg` is
 * for phones that colour every icon the same.
 */
const FULL = readFileSync('public/icon.svg', 'utf8')
const SMALL = readFileSync('public/favicon.svg', 'utf8')
const PLAIN = readFileSync('public/icon-monochrome.svg', 'utf8')

const ICONS = [
  // iPhones and Android phones cut the corners off these themselves.
  { file: 'apple-touch-icon.png', picture: FULL, size: 180, corner: 0, scale: 1 },
  // Some phones cut a circle, so everything that matters is nearer the middle.
  { file: 'icon-maskable-192.png', picture: FULL, size: 192, corner: 0, scale: 0.84 },
  { file: 'icon-maskable-512.png', picture: FULL, size: 512, corner: 0, scale: 0.84 },
  { file: 'icon-192.png', picture: FULL, size: 192, corner: 42, scale: 1 },
  { file: 'icon-512.png', picture: FULL, size: 512, corner: 112, scale: 1 },
  { file: 'icon-monochrome-512.png', picture: PLAIN, size: 512, corner: 0, scale: 1 },
  { file: 'favicon-96.png', picture: SMALL, size: 96, corner: 0, scale: 1 },
]

const browser = await chromium.launch()

async function draw(picture: string, size: number, corner = 0, scale = 1) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  // A smaller picture has more of the same sky round it.
  const around = scale < 1 ? 'background:linear-gradient(#070b1f 8%,#14265a 54%,#2a5aa6 92%)' : ''
  await page.setContent(
    `<style>body{margin:0;height:100vh;display:grid;place-items:center;${around}}
    svg{display:block;width:${scale * 100}vw;border-radius:${corner}px}
    ${scale < 1 ? 'svg>rect{display:none}' : ''}</style>${picture}`,
  )
  const png = await page.screenshot({ omitBackground: true })
  await page.close()
  return png
}

for (const { file, picture, size, corner, scale } of ICONS) {
  writeFileSync(`public/${file}`, await draw(picture, size, corner, scale))
}
const small = []
for (const size of [16, 32, 48]) small.push({ size, png: await draw(SMALL, size) })
writeFileSync('public/favicon.ico', makeIconFile(small))
await browser.close()
