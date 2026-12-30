import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  type BufferGeometry,
  type Texture,
} from 'three'
import type { BuiltModel } from './satellite-models.ts'

/*
 * Satellites that nobody has given away a model of, made from shapes at their real sizes, in metres.
 * Y is away from the Earth, X is behind and Z is to the left, as in `detail-scene.ts`.
 */

/** Makes a random number from 0 to 1 that is the same every time, so that a model never changes. */
function createRandom(seed: number) {
  let state = seed
  return () => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296
    return state / 4_294_967_296
  }
}

const SIZE = 256

function makeTexture(paint: (x: number, y: number) => readonly [number, number, number]): Texture {
  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) data.set([...paint(x, y), 255], (y * SIZE + x) * 4)
  }
  const texture = new DataTexture(data, SIZE, SIZE)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

/** Eight by eight solar cells, each a slightly different blue, with the silver wires between them. */
function paintCells(): Texture {
  const random = createRandom(7)
  const shades = Array.from({ length: 64 }, () => 0.8 + random() * 0.4)
  const cell = SIZE / 8
  const texture = makeTexture((x, y) => {
    const [across, down] = [x % cell, y % cell]
    const isGap = across < 1.5 || down < 1.5
    const isCorner = across + down < 6 || cell * 2 - across - down < 6
    if (isGap || isCorner) return [126, 128, 134]
    if (across % 8 < 0.8) return [52, 66, 118]
    const shade = shades[Math.floor(x / cell) + 8 * Math.floor(y / cell)] ?? 1
    return [14 * shade, 24 * shade, 74 * shade]
  })
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** The shorter way round, as the picture repeats. */
const apart = (a: number, b: number) => Math.min(Math.abs(a - b), SIZE - Math.abs(a - b))

/** The creases of foil, as a normal map: many flat facets that each lean their own way. */
function paintCreases(): Texture {
  const random = createRandom(3)
  const facets = Array.from({ length: 130 }, () => ({
    x: random() * SIZE,
    y: random() * SIZE,
    leanX: (random() - 0.5) * 120,
    leanY: (random() - 0.5) * 120,
  }))
  return makeTexture((x, y) => {
    let nearest = facets[0]
    let least = Infinity
    for (const facet of facets) {
      const distance = apart(facet.x, x) ** 2 + apart(facet.y, y) ** 2
      if (distance < least) [least, nearest] = [distance, facet]
    }
    return [128 + (nearest?.leanX ?? 0), 128 + (nearest?.leanY ?? 0), 235]
  })
}

const paint = (colour: string, roughness = 0.6, metalness = 0) =>
  new MeshStandardMaterial({ color: new Color(colour), roughness, metalness })

function makeMaterials() {
  const creases = paintCreases()
  creases.repeat.set(2.5, 2.5)
  const foil = (colour: string, roughness: number) =>
    new MeshStandardMaterial({
      color: new Color(colour),
      metalness: 0.9,
      roughness,
      normalMap: creases,
      normalScale: new Vector2(0.45, 0.45),
    })
  return {
    gold: foil('#e0a63c', 0.32),
    silver: foil('#d6d9de', 0.3),
    white: paint('#eceff2'),
    grey: paint('#8d949d', 0.5, 0.4),
    dark: paint('#23262c', 0.5, 0.3),
    metal: paint('#b9bec6', 0.35, 0.9),
    green: paint('#66785e'),
    copper: paint('#a5673f', 0.4, 0.8),
    glass: paint('#05070c', 0.08, 0.6),
    cells: new MeshStandardMaterial({ map: paintCells(), roughness: 0.28, metalness: 0.35 }),
    back: paint('#c9b48a', 0.7),
    dish: new MeshStandardMaterial({ color: '#eef0f2', roughness: 0.55, side: DoubleSide }),
  }
}

type Materials = ReturnType<typeof makeMaterials>
type Place = readonly [x: number, y: number, z: number]

function createKit(materials: Materials) {
  const group = new Group()
  const add = (geometry: BufferGeometry, material: MeshStandardMaterial, at: Place, to = group) => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(...at)
    to.add(mesh)
    return mesh
  }
  const box = (size: Place, at: Place, material: MeshStandardMaterial, to = group) =>
    add(new BoxGeometry(...size), material, at, to)
  /** Its length is along Y, unless it is turned. */
  const tube = (
    [top, bottom, length]: readonly [number, number, number],
    at: Place,
    material: MeshStandardMaterial,
    along: 'x' | 'y' | 'z' = 'y',
    to = group,
  ) => {
    const mesh = add(new CylinderGeometry(top, bottom, length, 48), material, at, to)
    if (along === 'x') mesh.rotation.z = -Math.PI / 2
    if (along === 'z') mesh.rotation.x = Math.PI / 2
    return mesh
  }

  /** A flat wing of solar cells in the X and Z plane, with its frame. `cell` is how wide a picture is. */
  function wing([wide, long]: readonly [number, number], at: Place, sections = 1, to = group) {
    const holder = new Group()
    holder.position.set(...at)
    to.add(holder)
    const each = long / sections
    for (let section = 0; section < sections; section += 1) {
      const z = (section + 0.5) * each - long / 2
      const size = [wide, each * 0.97] as const
      const face = new PlaneGeometry(...size)
      const places = face.getAttribute('uv')
      for (let index = 0; index < places.count; index += 1) {
        places.setXY(index, places.getX(index) * wide, places.getY(index) * size[1])
      }
      const cells = add(face, materials.cells, [0, 0.022, z], holder)
      cells.rotation.x = -Math.PI / 2
      box([wide, 0.04, size[1]], [0, 0, z], materials.back, holder)
      for (const x of [-wide / 2, wide / 2]) {
        box([0.05, 0.07, size[1]], [x, 0, z], materials.metal, holder)
      }
    }
    return holder
  }

  /** A dish that looks along Y, with its feed held in front. */
  function dish(radius: number, at: Place, to = group) {
    const holder = new Group()
    holder.position.set(...at)
    to.add(holder)
    const outline = Array.from({ length: 25 }, (_, step) => {
      const out = (step / 24) * radius
      return new Vector2(out, (out * out) / (radius * 1.7))
    })
    add(new LatheGeometry(outline, 64), materials.dish, [0, 0, 0], holder)
    const rim = add(
      new TorusGeometry(radius, radius * 0.02, 8, 64),
      materials.metal,
      [0, radius / 1.7, 0],
      holder,
    )
    rim.rotation.x = Math.PI / 2
    tube(
      [radius * 0.07, radius * 0.12, radius * 0.2],
      [0, radius * 0.95, 0],
      materials.dark,
      'y',
      holder,
    )
    for (const turn of [0, 1, 2]) {
      const angle = (turn / 3) * Math.PI * 2
      const strut = tube(
        [radius * 0.012, radius * 0.012, radius * 0.86],
        [Math.cos(angle) * radius * 0.42, radius * 0.72, Math.sin(angle) * radius * 0.42],
        materials.metal,
        'y',
        holder,
      )
      strut.rotation.set(-Math.sin(angle) * 1.05, 0, Math.cos(angle) * 1.05)
    }
    return holder
  }

  return {
    group,
    box,
    tube,
    wing,
    dish,
    ball: (radius: number, at: Place, material: MeshStandardMaterial) =>
      add(new SphereGeometry(radius, 48, 32), material, at),
  }
}

type Kit = ReturnType<typeof createKit>
type Build = (kit: Kit, materials: Materials) => void

/** SpaceX's second design: a flat body the size of a large car, and two long wings. */
const buildStarlink: Build = ({ box, tube, wing, dish }, { white, grey, dark, metal, silver }) => {
  box([4.1, 0.22, 2.7], [0, 0, 0], silver)
  box([4, 0.06, 2.6], [0, 0.13, 0], white)
  // The aerials that talk to people's dishes, which face the Earth.
  for (const x of [-1.45, -0.49, 0.49, 1.45]) {
    box([0.86, 0.05, 1.55], [x, -0.13, 0.35], white)
    box([0.78, 0.02, 1.45], [x, -0.165, 0.35], grey)
  }
  for (const x of [-1.2, 1.2]) dish(0.32, [x, -0.2, -0.95]).rotation.set(Math.PI + 0.3, 0, 0)
  // The lasers that talk to other satellites, and the engine.
  for (const x of [-1.85, 0, 1.85]) {
    tube([0.13, 0.15, 0.22], [x, 0.22, 1.15], dark)
    tube([0.1, 0.1, 0.03], [x, 0.34, 1.15], metal)
  }
  tube([0.12, 0.2, 0.3], [2.15, 0, -0.5], dark, 'x')
  for (const side of [-1, 1]) {
    tube([0.06, 0.06, 1.3], [0, 0.16, side * 1.9], metal, 'z')
    wing([3.6, 12.4], [0, 0.18, side * 8.7], 12)
  }
}

/** Like the third generation of GPS. */
const buildNavigation: Build = (
  { box, tube, wing },
  { gold, white, dark, metal, silver, copper },
) => {
  box([1.8, 3, 2], [0, 0, 0], gold)
  for (const x of [-0.92, 0.92]) box([0.05, 2.5, 1.7], [x, 0.1, 0], white)
  box([1.95, 0.1, 2.15], [0, -1.55, 0], silver)
  // The aerials that send out the time, in two rings.
  for (let index = 0; index < 12; index += 1) {
    const isInner = index < 4
    const angle = (index / (isInner ? 4 : 8)) * Math.PI * 2 + (isInner ? Math.PI / 4 : 0)
    const out = isInner ? 0.26 : 0.72
    const at = [Math.cos(angle) * out, Math.sin(angle) * out] as const
    tube([0.13, 0.13, 0.05], [at[0], -1.63, at[1]], metal)
    tube([0.075, 0.1, 0.72], [at[0], -1.98, at[1]], copper)
    tube([0.012, 0.012, 0.2], [at[0], -2.43, at[1]], metal)
  }
  tube([0.05, 0.05, 1.5], [0.7, -2, 1], metal)
  tube([0.35, 0.18, 0.5], [0, 1.72, 0], dark)
  for (const [x, z] of [
    [-0.8, -0.9],
    [0.8, -0.9],
    [-0.8, 0.9],
    [0.8, 0.9],
  ] as const) {
    tube([0.09, 0.03, 0.18], [x, 1.58, z], dark)
  }
  for (const side of [-1, 1]) {
    tube([0.05, 0.05, 1.6], [0, 0.3, side * 1.75], metal, 'z')
    wing([2.1, 5.8], [0, 0.3, side * 5.4], 3)
  }
}

/** The Chinese space station: three modules in a T, with a ship at each free door. */
const buildTiangong: Build = (
  { box, tube, wing, ball },
  { white, grey, dark, metal, green, silver },
) => {
  /** A module along X or Z, from its narrow part to its wide part. */
  function module(along: 'x' | 'z', from: number, to: number) {
    const way = Math.sign(to - from)
    const at = (distance: number): Place => {
      const place = from + way * distance
      return along === 'x' ? [place, 0, 0] : [0, 0, place]
    }
    const long = Math.abs(to - from)
    tube([1.4, 1.4, long * 0.42], at(long * 0.21), white, along)
    tube([way > 0 ? 2.1 : 1.4, way > 0 ? 1.4 : 2.1, long * 0.08], at(long * 0.46), silver, along)
    tube([2.1, 2.1, long * 0.5], at(long * 0.75), white, along)
    for (const part of [0.1, 0.2, 0.3, 0.55, 0.68, 0.81, 0.94]) {
      const radius = part < 0.45 ? 1.43 : 2.13
      tube([radius, radius, 0.12], at(long * part), grey, along)
    }
    tube([1.7, 1.7, 0.3], at(long + 0.15), dark, along)
  }
  ball(1.65, [0, 0, 0], white)
  module('x', 1.5, 16.5)
  module('z', 1.5, 18.5)
  module('z', -1.5, -18.5)

  // Two ships: people come in one, and supplies in the other.
  tube([0.9, 1.25, 2.2], [-2.8, 0, 0], green, 'x')
  tube([1.25, 1.25, 2.8], [-5.2, 0, 0], green, 'x')
  tube([1.1, 1.1, 2.6], [-7.8, 0, 0], grey, 'x')
  tube([1.65, 1.65, 6.4], [20.2, 0, 0], white, 'x')
  tube([1.1, 1.3, 1.8], [24.2, 0, 0], grey, 'x')
  for (const side of [-1, 1]) {
    wing([1.5, 6.4], [-7.8, 0, side * 4.5], 4)
    wing([1.6, 6.8], [23.8, 0, side * 4.8], 4)
    // The core's own wings, and the long ones at the ends of the T.
    tube([0.12, 0.12, 1.6], [5.4, 0.4, side * 2], metal, 'z')
    wing([2.8, 12], [5.4, 0.4, side * 8.4], 8)
    tube([0.35, 0.35, 3], [0, 0, side * 20.2], metal, 'z')
    for (const way of [-1, 1]) {
      tube([0.12, 0.12, 2], [way * 1.2, 0, side * 21.3], metal, 'x')
      const long = wing([4.2, 25], [way * 14.8, 0, side * 21.3], 14)
      long.rotation.y = Math.PI / 2
    }
  }
  // The arm that carries astronauts.
  for (const [at, turn] of [
    [[1.8, 2.6, 1.2], 0.5],
    [[5.6, 3.6, 1.2], -0.2],
  ] as const) {
    const arm = box([4.2, 0.3, 0.3], [...at], white)
    arm.rotation.z = turn
    ball(0.32, [at[0] + 2, at[1] + Math.sin(turn) * 2, 1.2], grey)
  }
}

/** A large upper stage, much like that of the Zenit, which is the brightest of them. */
const buildRocket: Build = ({ box, tube }, { white, grey, dark, metal, copper, silver }) => {
  tube([1.95, 1.95, 7.6], [0, 0, 0], white, 'x')
  tube([1.97, 1.97, 0.5], [-3.4, 0, 0], grey, 'x')
  tube([1.97, 1.97, 0.35], [0.4, 0, 0], grey, 'x')
  tube([1.97, 1.97, 0.8], [3.2, 0, 0], dark, 'x')
  tube([1.95, 1.3, 1], [-4.3, 0, 0], silver, 'x')
  tube([1.35, 1.35, 0.2], [-4.9, 0, 0], metal, 'x')
  for (let index = 0; index < 24; index += 1) {
    const angle = (index / 24) * Math.PI * 2
    const rib = box([6.4, 0.05, 0.08], [0, Math.cos(angle) * 1.96, Math.sin(angle) * 1.96], white)
    rib.rotation.x = angle
  }
  tube([0.55, 0.45, 0.7], [3.9, 0, 0], metal, 'x')
  tube([0.95, 0.35, 1.8], [5, 0, 0], copper, 'x').material = copper
  for (let index = 0; index < 4; index += 1) {
    const angle = (index / 4) * Math.PI * 2 + Math.PI / 4
    tube([0.22, 0.1, 0.6], [4, Math.cos(angle) * 1.4, Math.sin(angle) * 1.4], metal, 'x')
  }
  box([3, 0.25, 0.4], [1.2, 2.05, 0], grey)
}

/** A torn piece of a satellite: bent plates, foil and a snapped rod. */
const buildDebris: Build = ({ group, box, tube }, { silver, gold, grey, metal, cells }) => {
  const random = createRandom(11)
  const lean = () => (random() - 0.5) * 1.1
  for (const [size, at, material] of [
    [[1.6, 0.05, 1.1], [0, 0, 0], silver],
    [[0.9, 0.04, 0.8], [0.9, 0.2, 0.3], gold],
    [[0.7, 0.05, 0.6], [-0.8, -0.15, -0.2], grey],
    [[0.5, 0.03, 0.9], [0.1, 0.3, -0.6], cells],
  ] as const) {
    box(size, at, material).rotation.set(lean(), lean(), lean())
  }
  tube([0.03, 0.03, 2.1], [0.2, 0.1, 0.1], metal, 'x').rotation.set(0.4, 0.3, 1.2)
  // Bend the plates, so that nothing about them is straight.
  group.traverse((part) => {
    if (!(part instanceof Mesh) || !(part.geometry instanceof BoxGeometry)) return
    const { width, height, depth } = part.geometry.parameters
    part.geometry.dispose()
    const bent = new BoxGeometry(width, height, depth, 14, 1, 14)
    const places = bent.getAttribute('position')
    for (let index = 0; index < places.count; index += 1) {
      const [x, z] = [places.getX(index), places.getZ(index)]
      const crumple = Math.sin(x * 5.1 + z * 2) * 0.07 + Math.sin(z * 7.3 - x * 3) * 0.05
      places.setY(index, places.getY(index) + crumple + x * x * 0.12)
    }
    bent.computeVertexNormals()
    part.geometry = bent
  })
}

/** Something that looks down at the Earth, from a low orbit over the poles. */
const buildObserver: Build = (
  { box, tube, wing, dish },
  { gold, white, dark, metal, glass, silver },
) => {
  box([4, 1.7, 1.7], [0, 0, 0], gold)
  box([1.4, 1.9, 1.9], [1.5, 0, 0], white)
  box([0.7, 0.8, 0.9], [-1.4, -1.1, 0.2], silver)
  tube([0.28, 0.28, 0.3], [-1.4, -1.6, 0.2], glass)
  tube([0.4, 0.45, 1], [-0.3, -1.2, -0.3], dark)
  tube([0.36, 0.36, 0.05], [-0.3, -1.7, -0.3], glass)
  box([0.6, 0.7, 0.6], [0.6, -1.1, 0.4], white)
  dish(0.55, [1.5, -1.3, -0.3]).rotation.x = Math.PI
  for (const z of [-0.6, 0.6]) tube([0.02, 0.02, 1.8], [-1.9, -1.6, z], metal)
  tube([0.07, 0.07, 1.4], [0.6, 0.4, 1.5], metal, 'z')
  wing([2.6, 7.6], [0.6, 0.4, 6], 5).rotation.z = 0.35
}

/** What most satellites have in common. */
const buildGeneric: Build = ({ box, tube, wing, dish }, { gold, white, dark, metal, silver }) => {
  box([1.8, 2.2, 1.8], [0, 0, 0], gold)
  box([1.86, 0.12, 1.86], [0, 1.05, 0], silver)
  box([1.86, 0.12, 1.86], [0, -1.05, 0], silver)
  for (const x of [-0.92, 0.92]) box([0.05, 1.6, 1.3], [x, 0, 0], white)
  dish(0.85, [0, -1.15, 0]).rotation.x = Math.PI
  tube([0.3, 0.16, 0.45], [0, 1.33, 0], dark)
  tube([0.15, 0.18, 0.35], [0.55, -1.25, 0.65], dark)
  tube([0.02, 0.02, 1.5], [-0.75, -1.7, -0.75], metal)
  for (const side of [-1, 1]) {
    tube([0.05, 0.05, 1], [0, 0.1, side * 1.35], metal, 'z')
    wing([1.7, 5.4], [0, 0.1, side * 4.5], 4)
  }
}

const BUILDERS: Readonly<Record<BuiltModel, Build>> = {
  tiangong: buildTiangong,
  starlink: buildStarlink,
  navigation: buildNavigation,
  observer: buildObserver,
  rocket: buildRocket,
  debris: buildDebris,
  satellite: buildGeneric,
}

export function buildSatellite(model: BuiltModel): Group {
  const materials = makeMaterials()
  const kit = createKit(materials)
  BUILDERS[model](kit, materials)
  return kit.group
}
