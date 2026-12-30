// Makes the coastlines of the Globe View from Natural Earth data. Give it a folder that holds
// ne_50m_coastline.geojson, from https://github.com/nvkelso/natural-earth-vector (geojson folder).
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { convertCoastlines } from './coastlines.ts'

const OUTPUT = 'src/data/earth/coastlines.bin'

const folder = process.argv[2]
if (folder === undefined) throw new Error('Usage: pnpm convert-coastlines <folder>')

const packed = convertCoastlines(readFileSync(join(folder, 'ne_50m_coastline.geojson'), 'utf8'))
writeFileSync(OUTPUT, packed)
console.log(`${OUTPUT}: ${packed.length} bytes`)
