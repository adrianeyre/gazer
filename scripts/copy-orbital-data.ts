// Puts a copy of the default satellites in `public`, for the site to fall back on. Run it before
// each deploy's build.
import { copyOrbitalData } from './orbital-data.ts'

for (const line of await copyOrbitalData('public', 'https://gazer.adrianeyre.co.uk/')) {
  console.log(line)
}
