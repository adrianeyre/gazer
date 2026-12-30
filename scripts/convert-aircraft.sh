#!/usr/bin/env bash
#
# Makes the aircraft models of the Object Detail View again, in `src/data/detail/aircraft`.
#
#   scripts/convert-aircraft.sh <folder>
#
# The folder is a copy of https://github.com/Flightradar24/fr24-3d-models at commit
# dd53267690c6a4ecbb290a3acf0284333a5d68a9. Two of its models are left out, because they have licences
# of their own: the Millennium Falcon and Santa's sleigh. So is the An-225, which no longer flies.
#
# It needs Node.js and npm. The tools are used only here, so they are installed in a temporary folder
# and not in the project.

set -euo pipefail

from="$(cd "${1:?Say which folder holds the models}" && pwd)"
to="$(cd "$(dirname "$0")/.." && pwd)/src/data/detail/aircraft"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$to"

cd "$work"
npm init -y >/dev/null
npm install --silent --ignore-scripts gltf-pipeline@4.3.1 @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 \
  @gltf-transform/functions@4.5.1 sharp@0.35.6 gltfpack@1.3.0

cat >tidy.mjs <<'SCRIPT'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, textureCompress } from '@gltf-transform/functions'
import sharp from 'sharp'

const [from, to, name] = process.argv.slice(2)
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const model = await io.read(from)
const root = model.getRoot()

// Three of the 737s have a stray piece of a wing far below them. No 737 is 13 metres high.
if (['b736', 'b737', 'b739'].includes(name)) {
  const parts = root.listNodes().flatMap((node) =>
    (node.getMesh()?.listPrimitives() ?? []).map((part) => ({ part, m: node.getWorldMatrix() })),
  )
  const heights = ({ part, m }) => {
    const places = part.getAttribute('POSITION')
    return Array.from({ length: places.getCount() }, (_, index) => {
      const [x, y, z] = places.getElement(index, [])
      return m[1] * x + m[5] * y + m[9] * z + m[13]
    })
  }
  const all = parts.map(heights)
  const top = Math.max(...all.flatMap((some) => some.reduce((a, b) => Math.max(a, b), -Infinity)))
  parts.forEach(({ part }, which) => {
    const corners = part.getIndices()
    const kept = []
    for (let index = 0; index < corners.getCount(); index += 3) {
      const three = [0, 1, 2].map((corner) => corners.getScalar(index + corner))
      if (three.every((corner) => all[which][corner] > top - 13)) kept.push(...three)
    }
    corners.setArray(new (corners.getArray().constructor)(kept))
  })
}

// These two are far darker than white paint in daylight.
if (['cs100', 'cs300'].includes(name)) {
  for (const texture of root.listTextures()) {
    const bright = await sharp(texture.getImage()).linear(1.45, 0).png().toBuffer()
    texture.setImage(bright).setMimeType('image/png')
  }
}

await model.transform(
  dedup(),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, resize: [2048, 2048] }),
)
await io.write(to, model)
SCRIPT

for name in a318 a319 a320 a321 a332 a333 a343 a346 a359 a380 ask21 atr42 b736 b737 b738 b739 b744 \
  b748 b752 b753 b762 b763 b764 b772 b773 b788 b789 bae146 beluga citation crj700 crj900 cs100 cs300 \
  e170 e190 heli pa28 q400; do
  # They are glTF 1.0, which three.js no longer reads.
  ./node_modules/.bin/gltf-pipeline -i "$from/models/$name.glb" -o "$name.2.glb" >/dev/null
  node tidy.mjs "$name.2.glb" "$name.tidy.glb" "$name"
  ./node_modules/.bin/gltfpack -i "$name.tidy.glb" -o "$to/$name.glb" -cc -vtf -vp 16 >/dev/null 2>&1
done

{
  echo 'The models in this folder are changed copies of those in'
  echo 'https://github.com/Flightradar24/fr24-3d-models, which come from the FlightGear project.'
  echo 'scripts/convert-aircraft.sh makes them. They, and not the rest of Gazer, are under this licence.'
  echo
  cat "$from/LICENSE"
} >"$to/LICENSE.txt"
