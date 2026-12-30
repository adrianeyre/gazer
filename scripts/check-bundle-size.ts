// Fails when the core bundle in dist/ is too big. Run `pnpm build` first.
import { CORE_BUNDLE_LIMIT, measureCoreBundle } from './bundle-size.ts'

const files = measureCoreBundle('dist')
if (!files.some(({ path }) => path === 'index.html')) {
  throw new Error('dist/ has no index.html, so there is no build to measure')
}

const total = files.reduce((sum, { gzippedBytes }) => sum + gzippedBytes, 0)
const kilobytes = (bytes: number) => `${(bytes / 1000).toFixed(1)} kB`

for (const { path, gzippedBytes } of files) console.log(`${kilobytes(gzippedBytes)}  ${path}`)
console.log(`Core bundle: ${kilobytes(total)} gzipped, limit ${kilobytes(CORE_BUNDLE_LIMIT)}`)

if (total > CORE_BUNDLE_LIMIT) {
  console.error('The core bundle is over its limit.')
  process.exitCode = 1
}
