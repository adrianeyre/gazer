import {
  useEffect,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'

const KEY_ZOOM = 1.25

const KEY_TURNS: Partial<Record<string, readonly [right: number, up: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
}

const KEY_ZOOMS: Partial<Record<string, number>> = {
  '+': KEY_ZOOM,
  // The same key as + on most keyboards, without Shift.
  '=': KEY_ZOOM,
  '-': 1 / KEY_ZOOM,
}

const SCROLL_ZOOM = 0.0015
/** Browsers report a pinch on a trackpad as scrolling with Ctrl held, in much smaller steps. */
const TRACKPAD_PINCH_ZOOM = 0.01
/** Some mice scroll in lines or pages. This is about how many pixels each is worth. */
const PIXELS_PER_SCROLL_UNIT = [1, 33, 800]
/** One spin of a wheel should not go straight to a limit. */
const MOST_SCROLLED = 240

/** A finger that moves less than this is tapping, not dragging. */
export const TAP_WITHIN = 10
const LONGEST_TAP_MS = 700
/** How far from the middle Enter finds something, in pixels. */
const KEY_REACH = 60

/** How large the area is, in pixels. */
export interface AreaSize {
  width: number
  height: number
}

/** In pixels. */
export interface Drag extends AreaSize {
  /** How far one finger, or the mouse, has just moved. */
  right: number
  down: number
  /** How far it has gone in all since it was put down. */
  total: number
}

/** `at` is measured from the top left of the area. */
export type OnPick = (area: HTMLElement, at: Point, reach?: number) => void

export type OnPoint = (area: HTMLElement, at: Point | null) => void

interface Props {
  /** What it is and how to use it, for a screen reader. */
  label: string
  children: ReactNode
  onDrag: (drag: Drag) => void
  /** Told which way an arrow key points, as 1, 0 or -1. */
  onTurnKey: (right: number, up: number, size: AreaSize) => void
  /** Told how many times larger to make everything. */
  onZoom: (times: number) => void
  /** Told where it was tapped. Enter counts as a tap in the middle, with a longer reach. */
  onPick?: OnPick
  /** Told where a mouse is while nothing is pressed, or null once it has left. */
  onPoint?: OnPoint
}

interface Point {
  x: number
  y: number
}

/** Fills its parent, and turns touches, the mouse, a trackpad and keys into turns, zooms and taps. */
export function DragArea({ label, children, onDrag, onTurnKey, onZoom, onPick, onPoint }: Props) {
  // Read by listeners that are added only once.
  const zoom = useRef(onZoom)
  useEffect(() => {
    zoom.current = onZoom
  }, [onZoom])
  const area = useRef<HTMLDivElement>(null)
  /** The one or two fingers on it, or the mouse, by pointer id. */
  const pointers = useRef(new Map<number, Point>())
  /** How far the view has been dragged since it was touched, in pixels. */
  const dragged = useRef(0)
  /** When and where the touch began, if it may still turn out to be a tap. */
  const tap = useRef<{ at: Point; time: number } | null>(null)

  useEffect(() => {
    const element = area.current
    if (!element) return undefined

    function scroll(event: WheelEvent) {
      // Otherwise a pinch on a trackpad would zoom the whole page.
      event.preventDefault()
      const pixels = event.deltaY * (PIXELS_PER_SCROLL_UNIT[event.deltaMode] ?? 1)
      const scrolled = Math.min(MOST_SCROLLED, Math.max(-MOST_SCROLLED, pixels))
      zoom.current(Math.exp(-scrolled * (event.ctrlKey ? TRACKPAD_PINCH_ZOOM : SCROLL_ZOOM)))
    }

    // Safari on a Mac has its own events for a pinch on a trackpad, with the size since the start.
    let scaleBefore = 1
    function pinchTrackpad(event: Event) {
      event.preventDefault()
      const scale = 'scale' in event ? Number(event.scale) : NaN
      // An iPhone sends these too, but there the fingers are already followed as pointers.
      if (event.type === 'gesturechange' && scale > 0 && pointers.current.size === 0) {
        zoom.current(scale / scaleBefore)
      }
      scaleBefore = scale > 0 ? scale : 1
    }

    // A tap can open a card, which moves the controls. The browser would then send the click that comes
    // after a touch to whatever is under the finger by that time.
    const stopClick = (event: TouchEvent) => event.preventDefault()

    // React's own wheel events cannot stop the page from zooming.
    element.addEventListener('wheel', scroll, { passive: false })
    element.addEventListener('touchend', stopClick, { passive: false })
    element.addEventListener('gesturestart', pinchTrackpad)
    element.addEventListener('gesturechange', pinchTrackpad)
    return () => {
      element.removeEventListener('wheel', scroll)
      element.removeEventListener('touchend', stopClick)
      element.removeEventListener('gesturestart', pinchTrackpad)
      element.removeEventListener('gesturechange', pinchTrackpad)
    }
  }, [])

  function addPointer(event: PointerEvent<HTMLDivElement>) {
    // Follow two fingers at most, and only the main mouse button.
    if (pointers.current.size === 2 || event.button !== 0) return
    if (pointers.current.size === 0) {
      dragged.current = 0
      tap.current = { at: toPoint(event), time: event.timeStamp }
    } else {
      tap.current = null
    }
    pointers.current.set(event.pointerId, toPoint(event))
    // Keeps the drag going when the pointer leaves the window.
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function movePointer(event: PointerEvent<HTMLDivElement>) {
    const from = pointers.current.get(event.pointerId)
    if (!from) {
      // A finger is only ever where it taps.
      if (event.pointerType !== 'mouse' || event.buttons !== 0) return
      const { left, top } = event.currentTarget.getBoundingClientRect()
      onPoint?.(event.currentTarget, { x: event.clientX - left, y: event.clientY - top })
      return
    }
    const to = toPoint(event)
    pointers.current.set(event.pointerId, to)
    if (tap.current && distance(tap.current.at, to) > TAP_WITHIN) tap.current = null

    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1]
    if (other) {
      const before = distance(from, other)
      const after = distance(to, other)
      if (before > 0 && after > 0) onZoom(after / before)
      return
    }
    dragged.current += distance(from, to)
    onDrag({
      right: to.x - from.x,
      down: to.y - from.y,
      total: dragged.current,
      ...sizeOf(event.currentTarget),
    })
  }

  function liftPointer(event: PointerEvent<HTMLDivElement>) {
    const { current } = tap
    tap.current = null
    if (!current || event.timeStamp - current.time > LONGEST_TAP_MS) return
    const { left, top } = event.currentTarget.getBoundingClientRect()
    onPick?.(event.currentTarget, { x: event.clientX - left, y: event.clientY - top })
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    // Leave browser shortcuts such as Alt+Left and Ctrl+Plus alone.
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const change = KEY_TURNS[event.key]
    const times = KEY_ZOOMS[event.key]
    if (change) {
      onTurnKey(change[0], change[1], sizeOf(event.currentTarget))
    } else if (times) {
      onZoom(times)
    } else if (event.key === 'Enter') {
      const { clientWidth, clientHeight } = event.currentTarget
      onPick?.(event.currentTarget, { x: clientWidth / 2, y: clientHeight / 2 }, KEY_REACH)
    } else {
      return
    }
    event.preventDefault()
  }

  return (
    // The rules below do not know that "application" is an interactive role.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={area}
      role="application"
      aria-label={label}
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      // The focus ring is drawn over the canvas, which would hide an ordinary outline. The dark ring
      // inside the white one keeps it visible against a bright view.
      className="group relative isolate h-full cursor-grab touch-none outline-none select-none after:pointer-events-none after:absolute after:inset-1 after:border-night after:outline-white focus-visible:after:border-2 focus-visible:after:outline-2 active:cursor-grabbing"
      onPointerDown={addPointer}
      onPointerMove={movePointer}
      onPointerUp={liftPointer}
      onPointerLeave={(event) => onPoint?.(event.currentTarget, null)}
      onPointerCancel={() => {
        tap.current = null
      }}
      onLostPointerCapture={(event) => pointers.current.delete(event.pointerId)}
      onKeyDown={handleKey}
    >
      {children}
      {/* What Enter would pick out. It shows only for someone using a keyboard. */}
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 hidden size-4 -translate-1/2 rounded-full border-2 border-white outline-1 outline-night group-focus-visible:block"
      />
    </div>
  )
}

const sizeOf = ({ clientWidth, clientHeight }: HTMLElement): AreaSize => ({
  width: clientWidth,
  height: clientHeight,
})
const toPoint = (event: MouseEvent): Point => ({ x: event.clientX, y: event.clientY })
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
