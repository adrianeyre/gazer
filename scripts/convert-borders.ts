// Makes the shapes and borders of the Landmarks from Natural Earth data. Give it a folder that holds
// ne_50m_admin_0_map_subunits.geojson, ne_50m_admin_0_boundary_lines_land.geojson and
// ne_50m_admin_0_breakaway_disputed_areas.geojson, from
// https://github.com/nvkelso/natural-earth-vector (geojson folder). The list of what each land is, in
// src/data/landmarks/landmarks.ts, is Gazer's own.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { packShapes } from '../src/data/landmarks/shape-format.ts'
import { convertBorders, LEFT_OUT } from './borders.ts'

const OUTPUT = 'src/data/landmarks/shapes.bin'

const folder = process.argv[2]
if (folder === undefined) throw new Error('Usage: pnpm convert-borders <folder>')

const read = (name: string) => readFileSync(join(folder, `ne_50m_admin_0_${name}.geojson`), 'utf8')
const shapes = convertBorders({
  subunits: read('map_subunits'),
  borders: read('boundary_lines_land'),
  disputedAreas: read('breakaway_disputed_areas'),
})
const packed = packShapes(shapes)
writeFileSync(OUTPUT, packed)
console.log(`${OUTPUT}: ${packed.length} bytes, ${shapes.lines.length} lines`)
for (const why of Object.values(LEFT_OUT)) console.log(`Left out: ${why}`)
