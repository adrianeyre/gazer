import { create } from 'zustand'
import { withStorage } from './device-storage.ts'

const STORAGE_KEY = 'gazer:windows'

/** Every window that can be moved and resized. Each one remembers its own place. */
export const WINDOWS = [
  /** The menu, which has the settings in it. */
  'settings',
  'about',
  'credits',
  'changelog',
  'policy',
  'search',
  'passes',
  'list',
  'landmarks',
  'share',
  'log',
  'place',
  'tour',
  'card',
  'quiz',
  /** The menu's list of Onboard Cameras. */
  'cameras',
  /** The Onboard Camera itself. */
  'camera',
] as const
export type WindowName = (typeof WINDOWS)[number]

/** Where a window is, in pixels from the top left corner of the area it can move in. */
export interface Frame {
  x: number
  y: number
  width: number
  /** Null until someone resizes it. Until then, it is as tall as what is in it. */
  height: number | null
}

export interface Area {
  width: number
  height: number
}

/** The smallest a window can be made. Its title and buttons still fit. */
export const SMALLEST: Area = { width: 280, height: 200 }

type Frames = Readonly<Partial<Record<WindowName, Frame>>>

interface WindowStore {
  frames: Frames
  /** Moves a window without remembering it yet, as while it is dragged. */
  place: (name: WindowName, frame: Frame) => void
  /** Remembers where every window is now. */
  save: () => void
  /** Puts one window back where it belongs. */
  putBack: (name: WindowName) => void
  /** Puts all of them back. */
  reset: () => void
}

/** Where windows have been moved to. This device remembers it. */
export const useWindowStore = create<WindowStore>()((set, get) => ({
  frames: recallWindows(),
  place: (name, frame) => set(({ frames }) => ({ frames: { ...frames, [name]: frame } })),
  save: () => {
    const { frames } = get()
    withStorage((storage) => storage.setItem(STORAGE_KEY, JSON.stringify(frames)))
  },
  putBack: (name) => {
    const { [name]: _, ...frames } = get().frames
    set({ frames })
    get().save()
  },
  reset: () => {
    withStorage((storage) => storage.removeItem(STORAGE_KEY))
    set({ frames: {} })
  },
}))

/** Reads where the windows were. Anything missing or unusable is left where it belongs. */
export function recallWindows(): Frames {
  const text = withStorage((storage) => storage.getItem(STORAGE_KEY))
  let kept: unknown = null
  try {
    kept = JSON.parse(text ?? 'null')
  } catch {
    // Not something this wrote.
  }
  const all = new Map<string, unknown>(Object.entries(kept ?? {}))
  const frames: Partial<Record<WindowName, Frame>> = {}
  for (const name of WINDOWS) {
    const parts = new Map<string, unknown>(Object.entries(all.get(name) ?? {}))
    const [x, y, width, height] = ['x', 'y', 'width', 'height'].map((key) => parts.get(key))
    if (!isSize(x) || !isSize(y) || !isSize(width)) continue
    frames[name] = { x, y, width, height: isSize(height) ? height : null }
  }
  return frames
}

function isSize(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

const clamp = (value: number, low: number, high: number) =>
  Math.max(low, Math.min(Math.max(low, high), value))

/**
 * The frame as it fits in the area. The one that is remembered stays as it was, so that a window goes
 * back to its place when the browser is made larger again.
 */
export function fitFrame(frame: Frame, area: Area, smallest = SMALLEST): Frame {
  const width = clamp(frame.width, Math.min(smallest.width, area.width), area.width)
  const height =
    frame.height === null
      ? null
      : clamp(frame.height, Math.min(smallest.height, area.height), area.height)
  return {
    x: clamp(frame.x, 0, area.width - width),
    y: clamp(frame.y, 0, area.height - (height ?? smallest.height)),
    width,
    height,
  }
}

/** Which edges of a window a drag moves, such as `ne` for the top right corner. */
export type Edges = 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w' | 'nw'

/** The frame after its edges have been dragged this far. It never leaves the area. */
export function resizeFrame(
  frame: Frame & { height: number },
  edges: Edges,
  { right, down }: { right: number; down: number },
  area: Area,
  smallest = SMALLEST,
): Frame {
  let { x, y, width, height } = frame
  if (edges.includes('e')) width = clamp(width + right, smallest.width, area.width - x)
  if (edges.includes('s')) height = clamp(height + down, smallest.height, area.height - y)
  if (edges.includes('w')) {
    const end = x + width
    x = clamp(x + right, 0, end - smallest.width)
    width = end - x
  }
  if (edges.includes('n')) {
    const end = y + height
    y = clamp(y + down, 0, end - smallest.height)
    height = end - y
  }
  return { x, y, width, height }
}

/** Places to put a window with one press, for anyone who cannot drag. */
export type Tile = 'left' | 'right' | 'middle' | 'fill'

/** The space left around a window that is put somewhere with one press. */
const GAP = 12

export function tileFrame(
  tile: Tile,
  area: Area,
  now: Frame & { height: number },
  smallest = SMALLEST,
): Frame {
  const height = area.height - 2 * GAP
  const half = Math.min(Math.max(smallest.width, area.width / 2 - 1.5 * GAP), 560)
  switch (tile) {
    case 'left':
      return fitFrame({ x: GAP, y: GAP, width: half, height }, area, smallest)
    case 'right':
      return fitFrame({ x: area.width - half - GAP, y: GAP, width: half, height }, area, smallest)
    case 'fill':
      return fitFrame({ x: GAP, y: GAP, width: area.width - 2 * GAP, height }, area, smallest)
    default:
      return fitFrame(
        { ...now, x: (area.width - now.width) / 2, y: (area.height - now.height) / 2 },
        area,
        smallest,
      )
  }
}

/** Grows or shrinks a window around its middle. */
export function growFrame(
  frame: Frame & { height: number },
  by: number,
  area: Area,
  smallest = SMALLEST,
): Frame {
  const width = Math.max(smallest.width, frame.width + by)
  const height = Math.max(smallest.height, frame.height + by)
  return fitFrame(
    {
      x: frame.x - (width - frame.width) / 2,
      y: frame.y - (height - frame.height) / 2,
      width,
      height,
    },
    area,
    smallest,
  )
}
