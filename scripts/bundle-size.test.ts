import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { measureCoreBundle } from './bundle-size.ts'

let build: string

beforeEach(() => {
  build = mkdtempSync(join(tmpdir(), 'gazer-build-'))
  mkdirSync(join(build, 'assets'))
})
afterEach(() => rmSync(build, { recursive: true }))

test('counts gzipped code and styles in every folder, but not textures', () => {
  const script = 'console.log("sky");'.repeat(100)
  writeFileSync(join(build, 'index.html'), '<p>')
  writeFileSync(join(build, 'assets', 'app.js'), script)
  writeFileSync(join(build, 'assets', 'moon.ktx2'), 'texture')
  writeFileSync(join(build, 'assets', 'moon.jpg'), 'texture')

  expect(measureCoreBundle(build)).toEqual([
    { path: join('assets', 'app.js'), gzippedBytes: gzipSync(script).length },
    { path: 'index.html', gzippedBytes: gzipSync('<p>').length },
  ])
})
