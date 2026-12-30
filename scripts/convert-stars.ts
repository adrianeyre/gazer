// Makes the star and constellation files. Give it a folder that holds hyg_v44.csv, unzipped, from
// https://codeberg.org/astronexus/hyg, and constellations.json and constellations.lines.json from
// https://github.com/ofrohn/d3-celestial. docs/ATTRIBUTION.md gives the exact versions.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { packStars } from '../src/data/catalogs/star-format.ts'
import {
  convertConstellations,
  convertStars,
  nameStars,
  type ConstellationLines,
  type ConstellationNames,
} from './star-catalogue.ts'

const OUTPUT = 'src/data/catalogs'

const folder = process.argv[2]
if (folder === undefined) throw new Error('Usage: pnpm convert-stars <folder of source files>')

const read = (file: string) => readFileSync(join(folder, file), 'utf8')

const stars = convertStars(read('hyg_v44.csv').trimEnd().split('\n'))
const constellations = convertConstellations(
  // The script checks what it uses as it goes.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  JSON.parse(read('constellations.json')) as ConstellationNames,
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  JSON.parse(read('constellations.lines.json')) as ConstellationLines,
  stars,
)

// The files give stars by their places in the list, so always write all four together.
writeFileSync(join(OUTPUT, 'stars.bin'), packStars(stars))
writeFileSync(join(OUTPUT, 'star-names.json'), toJson(nameStars(stars)))
writeFileSync(join(OUTPUT, 'star-details.json'), toJson(stars.map(({ details }) => details)))
writeFileSync(join(OUTPUT, 'constellations.json'), toJson(constellations))
console.log(`${OUTPUT}: ${stars.length} stars and ${constellations.length} constellations`)

/** One item to a line, so that a change is easy to see. */
function toJson(items: readonly unknown[]): string {
  return `[\n${items.map((item) => JSON.stringify(item)).join(',\n')}\n]\n`
}
