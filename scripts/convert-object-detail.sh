#!/usr/bin/env bash
#
# Makes the textures and the satellite models of the Object Detail View again, in `src/data/detail`.
# `convert-relief.py` makes the relief maps.
#
#   scripts/convert-object-detail.sh <folder>
#
# The folder must hold these, whose sources are in docs/ATTRIBUTION.md:
#
#   8k_sun.jpg 8k_mercury.jpg 4k_venus_atmosphere.jpg 8k_moon.jpg 8k_mars.jpg 8k_jupiter.jpg
#   8k_saturn.jpg 8k_saturn_ring_alpha.png 2k_uranus.jpg 2k_neptune.jpg
#   8k_earth_daymap.jpg 8k_earth_nightmap.jpg 8k_earth_clouds.jpg      (Solar System Scope)
#   iss.glb                                                            (NASA, model D, IGOAL)
#   aqua.glb aura.glb cubesat.glb cygnss.glb fermi.glb goes.glb gpm.glb hubble.glb landsat8.glb
#   npp.glb sentinel6.glb ssl1300.glb tdrs.glb                         (NASA)
#
# It needs ffmpeg, cwebp, Node.js and npm. The tools for the model are used only here, so they are
# installed in a temporary folder and not in the project.

set -euo pipefail

from="$(cd "${1:?Say which folder holds the files}" && pwd)"
to="$(cd "$(dirname "$0")/.." && pwd)/src/data/detail"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$to"

# texture <source> <name> <width> <height> <quality>
texture() {
  ffmpeg -v error -y -i "$from/$1" -vf "scale=$3:$4:flags=lanczos" "$work/texture.png"
  cwebp -quiet -m 6 -q "$5" "$work/texture.png" -o "$to/$2.webp"
}

for body in sun:8k_sun mercury:8k_mercury venus:4k_venus_atmosphere moon:8k_moon mars:8k_mars \
  jupiter:8k_jupiter saturn:8k_saturn; do
  texture "${body#*:}.jpg" "${body%%:*}-2k" 2048 1024 80
  texture "${body#*:}.jpg" "${body%%:*}-4k" 4096 2048 75
done
# There is nothing sharper to be had of these.
texture 2k_uranus.jpg uranus-2k 2048 1024 80
texture 2k_neptune.jpg neptune-2k 2048 1024 80
# Every row is the same, so a few are enough.
texture 8k_saturn_ring_alpha.png saturn-rings 2048 4 90

# For large screens. Mercury and the Moon are rough all over, so they need more squeezing.
cwebp -quiet -m 6 -q 48 "$from/8k_mercury.jpg" -o "$to/mercury-8k.webp"
cwebp -quiet -m 6 -q 52 "$from/8k_moon.jpg" -o "$to/moon-8k.webp"
cwebp -quiet -m 4 -q 72 "$from/8k_mars.jpg" -o "$to/mars-8k.webp"
cwebp -quiet -m 4 -q 74 "$from/8k_earth_daymap.jpg" -o "$to/earth-8k.webp"
cwebp -quiet -m 4 -q 78 -resize 4096 2048 "$from/8k_earth_daymap.jpg" -o "$to/earth-4k.webp"
cwebp -quiet -q 70 -resize 4096 2048 "$from/8k_earth_clouds.jpg" -o "$to/earth-clouds.webp"
cwebp -quiet -q 72 -resize 4096 2048 "$from/8k_earth_nightmap.jpg" -o "$to/earth-night-4k.webp"

cd "$work"
npm init -y >/dev/null
npm install --silent --ignore-scripts @gltf-transform/core@4.5.1 @gltf-transform/extensions@4.5.1 \
  @gltf-transform/functions@4.5.1 draco3dgltf@1.5.9 sharp@0.35.6 gltfpack@1.3.0

cat >strip.mjs <<'SCRIPT'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, textureCompress } from '@gltf-transform/functions'
import draco from 'draco3dgltf'
import sharp from 'sharp'

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() })
const model = await io.read(process.argv[2])
const root = model.getRoot()

for (const material of root.listMaterials()) {
  // Metal is black without something to reflect, and the rest is too fine to see.
  material
    .setNormalTexture(null)
    .setMetallicRoughnessTexture(null)
    .setOcclusionTexture(null)
    .setEmissiveTexture(null)
    .setMetallicFactor(0)
    .setRoughnessFactor(1)
    // The two sides of a solar panel are in the same place, so only one may be drawn.
    .setDoubleSided(false)
  if (material.getAlphaMode() === 'BLEND') material.setAlphaMode('MASK').setAlphaCutoff(0.5)
}

for (const node of root.listNodes()) {
  const name = node.getName()
  // The original is a mirror image: its writing is backwards, and port and starboard are swapped.
  if (name === 'SSREF_IGOAL') {
    const [x, y, z] = node.getScale()
    node.setScale([x, y, -z])
  }
  // Handrails, bolts and cables are most of the triangles, and smaller than a pixel.
  const isSmall = /details|handrail|connector/i.test(name)
  if (isSmall && !/array|antenna|radiator|IROSA_Deployed/i.test(name)) node.setMesh(null)

  // In the original, the large radiators are given the picture of a solar panel. They are white.
  if (!/^[PS]1_Radiator$/.test(name)) continue
  for (const part of node.getMesh().listPrimitives()) {
    const places = part.getAttribute('TEXCOORD_0')
    for (let index = 0; index < (places?.getCount() ?? 0); index += 1) {
      const [across, down] = places.getElement(index, [])
      if (across < 0.23 || down < 0) places.setElement(index, [0.93, 0.1])
    }
  }
}

for (const part of root.listMeshes().flatMap((mesh) => mesh.listPrimitives())) {
  for (const name of part.listSemantics()) {
    if (!['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(name)) part.setAttribute(name, null)
  }
}
for (const extension of root.listExtensionsUsed()) {
  if (extension.extensionName === 'KHR_draco_mesh_compression') extension.dispose()
}
await model.transform(
  dedup(),
  prune(),
  textureCompress({
    encoder: sharp,
    targetFormat: 'webp',
    quality: Number(process.argv[5]),
    resize: [Number(process.argv[4]), Number(process.argv[4])],
  }),
)
await io.write(process.argv[3], model)
SCRIPT
node strip.mjs "$from/iss.glb" stripped.glb 512 72
npx gltfpack -i stripped.glb -o "$to/iss.glb" -cc -vtf -vp 16 -si 0.1 -se 0.002
node strip.mjs "$from/iss.glb" stripped-large.glb 1024 80
npx gltfpack -i stripped-large.glb -o "$to/iss-large.glb" -cc -vtf -vp 16 -si 0.3 -se 0.0006

# The others are small enough to keep whole, but for their pictures and a few with too many triangles.
cat >shrink.mjs <<'SCRIPT'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, textureCompress } from '@gltf-transform/functions'
import draco from 'draco3dgltf'
import sharp from 'sharp'

const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() })
const model = await io.read(process.argv[2])
for (const extension of model.getRoot().listExtensionsUsed()) {
  if (extension.extensionName === 'KHR_draco_mesh_compression') extension.dispose()
}
await model.transform(
  dedup(),
  prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 82, resize: [1024, 1024] }),
)
await io.write(process.argv[3], model)
SCRIPT
# Each with how much of its triangles to keep.
for each in aqua:0.6 aura:1 cubesat:1 cygnss:1 fermi:0.4 goes:1 gpm:0.4 hubble:1 landsat8:1 npp:1 \
  sentinel6:1 ssl1300:0.4 tdrs:1; do
  name="${each%:*}"
  node shrink.mjs "$from/$name.glb" "$name.glb"
  npx gltfpack -i "$name.glb" -o "$to/sat-$name.glb" -cc -vtf -vp 16 -si "${each#*:}" -se 0.001
done

ls -l "$to"
