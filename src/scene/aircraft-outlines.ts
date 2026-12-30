import { CanvasTexture } from 'three'
import type { AircraftShape } from '../data/aircraft/aircraft-shape.ts'

/** `unknown-direction` is a plain dot, because a nose would claim to know the way it is flying. */
export type OutlineName = AircraftShape | 'unknown-direction'

/** In the order they are in the texture. */
export const OUTLINES: readonly OutlineName[] = [
  'narrowbody',
  'widebody',
  'regional',
  'light',
  'helicopter',
  'generic',
  'unknown-direction',
]

type Points = readonly (readonly [x: number, y: number])[]

interface Outline {
  /** How large to draw it, next to the others. */
  size: number
  /** Roughly how wide a real one is, in metres. */
  spanMetres: number
  /**
   * The right half, from the nose down to the tail, with the nose at the top. X is the distance from
   * the middle. The square is 64 wide and high, and Y runs from -32 to 32.
   */
  right: Points
  /** More parts on the right, such as engines, each repeated on the left. */
  extras?: readonly Points[]
}

/** Drawn for Gazer, from above. Each must keep about 4 clear of the edge, for the dark line around it. */
const SHAPES: Record<OutlineName, Outline> = {
  narrowbody: {
    size: 1,
    spanMetres: 36,
    right: [
      [0, -28],
      [1.8, -26],
      [2.8, -22],
      [2.8, -7],
      [26, 9],
      [26, 13],
      [2.8, 6],
      [2.4, 18],
      [10, 24],
      [10, 27],
      [1.2, 25],
      [0, 28],
    ],
    extras: [
      [
        [8, -8],
        [11.5, -8],
        [11.5, 1],
        [8, -1],
      ],
    ],
  },
  widebody: {
    size: 1.25,
    spanMetres: 62,
    right: [
      [0, -28],
      [2.6, -26],
      [4, -21],
      [4, -9],
      [28, 9],
      [28, 12],
      [15, 7.5],
      [4, 6],
      [3.2, 17],
      [11.5, 23.5],
      [11.5, 26.5],
      [1.6, 25],
      [0, 28],
    ],
    extras: [
      [
        [8, -11],
        [12, -11],
        [12, -1],
        [8, -4],
      ],
      [
        [17, -4],
        [21, -4],
        [21, 5],
        [17, 2],
      ],
    ],
  },
  regional: {
    size: 0.9,
    spanMetres: 25,
    right: [
      [0, -28],
      [1.6, -26],
      [2.6, -21],
      [2.6, -3],
      [23, 5],
      [23, 9],
      [2.6, 7],
      [2, 20],
      [1.4, 23],
      [11, 25],
      [11, 28],
      [0, 28],
    ],
    extras: [
      [
        [2, 10],
        [6.5, 10],
        [6.5, 18],
        [2, 18],
      ],
    ],
  },
  light: {
    size: 0.85,
    spanMetres: 11,
    right: [
      [0, -20],
      [9, -20],
      [9, -17.5],
      [2.6, -17.5],
      [3.4, -9],
      [27, -9],
      [27, -1],
      [3.2, 0],
      [1.6, 16],
      [10, 17],
      [10, 22],
      [0, 23],
    ],
  },
  helicopter: {
    size: 0.95,
    spanMetres: 13,
    right: [
      [0, -19],
      [4, -17],
      [6, -11],
      [6, -2],
      [4, 5],
      [1.6, 9],
      [1.4, 21],
      [7, 21],
      [7, 24.5],
      [1.4, 24.5],
      [1.2, 28],
      [0, 28],
    ],
    // One half of a cross of rotor blades.
    extras: [
      [
        [1, -8],
        [19.5, -26.5],
        [22.5, -23.5],
        [4, -5],
      ],
      [
        [4, -7],
        [22.5, 11.5],
        [19.5, 14.5],
        [1, -4],
      ],
    ],
  },
  generic: {
    size: 0.9,
    spanMetres: 30,
    right: [
      [0, -26],
      [3, -14],
      [24, 14],
      [24, 19],
      [3, 13],
      [0, 24],
    ],
  },
  'unknown-direction': {
    size: 0.6,
    spanMetres: 30,
    right: Array.from({ length: 13 }, (_, step) => {
      const angle = (step / 12) * Math.PI
      return [18 * Math.sin(angle), -18 * Math.cos(angle)] as const
    }),
  },
}

export const outlineSize = (name: OutlineName) => SHAPES[name].size
export const outlineSpanKm = (name: OutlineName) => SHAPES[name].spanMetres / 1000

const mirror = (points: Points) => points.map(([x, y]) => [-x, y] as const)

/** The outline as the path of an SVG, on a square from -32 to 32. */
export function outlinePath(name: OutlineName): string {
  const { right, extras = [] } = SHAPES[name]
  const parts = [
    [...right, ...mirror(right).toReversed()],
    ...extras,
    // Turned round again, or a part that crosses the middle would cut a hole.
    ...extras.map((points) => mirror(points).toReversed()),
  ]
  return parts.map((points) => `M${points.map((point) => point.join(' ')).join('L')}Z`).join('')
}

const TILE = 256

/**
 * Every outline side by side. Red is the aircraft and green is the aircraft with a border, so that
 * the shader can choose the colours of both.
 */
export function createOutlineTexture(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = TILE * OUTLINES.length
  canvas.height = TILE
  const context = canvas.getContext('2d')
  if (context) {
    context.fillRect(0, 0, canvas.width, canvas.height)
    // Keeps the red and green apart where they overlap.
    context.globalCompositeOperation = 'lighten'
    context.lineJoin = 'round'
    OUTLINES.forEach((name, index) => {
      const path = new Path2D(outlinePath(name))
      context.setTransform(TILE / 64, 0, 0, TILE / 64, TILE * (index + 0.5), TILE / 2)
      context.fillStyle = '#f00'
      // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- not an array
      context.fill(path)
      context.strokeStyle = '#0f0'
      context.lineWidth = 6
      context.stroke(path)
      context.fillStyle = '#0f0'
      // oxlint-disable-next-line unicorn/no-array-fill-with-reference-type -- not an array
      context.fill(path)
    })
  }
  return new CanvasTexture(canvas)
}
