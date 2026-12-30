// Makes the city list from GeoNames data. Give it a folder that holds these files, unzipped, from
// https://download.geonames.org/export/dump/: cities15000.txt, admin1CodesASCII.txt, countryInfo.txt
// and alternateNamesV2.txt. The Capitals come from the facts, so run it again if those change.
import { createReadStream, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import type { LandmarkFacts } from '../src/data/landmarks/facts.ts'
import { landAt, makeLandMap } from '../src/data/landmarks/land-map.ts'
import { unpackShapes } from '../src/data/landmarks/shape-format.ts'
import { capitalNumbers, convertCities } from './geonames.ts'

const OUTPUT = 'src/data/cities/cities.txt'
const FACTS = 'src/data/landmarks/facts.json'
const SHAPES = 'src/data/landmarks/shapes.bin'

const folder = process.argv[2]
if (folder === undefined) throw new Error('Usage: pnpm convert-cities <folder of GeoNames files>')

const readLines = (file: string) => readFileSync(join(folder, file), 'utf8').trimEnd().split('\n')
const facts: LandmarkFacts = JSON.parse(readFileSync(FACTS, 'utf8'))
const landMap = makeLandMap(unpackShapes(new Uint8Array(readFileSync(SHAPES)).buffer))

const list = await convertCities({
  capitals: capitalNumbers(facts),
  landAt: (position) => landAt(landMap, position),
  cities: readLines('cities15000.txt'),
  regions: readLines('admin1CodesASCII.txt'),
  countries: readLines('countryInfo.txt'),
  otherNames: createInterface({ input: createReadStream(join(folder, 'alternateNamesV2.txt')) }),
})
writeFileSync(OUTPUT, list)
console.log(`${OUTPUT}: ${list.split('\n').length - 1} cities`)
