import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, RefObject } from 'react'
import {
  fitFrame,
  growFrame,
  resizeFrame,
  SMALLEST,
  tileFrame,
  useWindowStore,
  type Area,
  type Edges,
  type Frame,
  type Tile,
  type WindowName,
} from '../../store/window-store.ts'
import { useMedia } from '../useMedia.ts'

/** Below this, windows are sheets that fill the width, and there is nowhere to move them to. */
const ROOMY = '(width >= 40rem)'
/** What windows that belong to the view must stay inside, so that none covers the footer. */
export const WINDOW_AREA = 'data-window-area'
/** How far one press of an arrow key moves or resizes a window, in pixels. */
const KEY_STEP = 24
/** How much of the height a window takes at most, until someone makes it taller. */
const TALLEST = 0.9
/** A press that moves less than this is not a drag. */
const DRAG_AFTER = 3

type Sized = Frame & { height: number }

export interface WindowFrame {
  /** Whether there is room to move it. */
  canMove: boolean
  /** Whether it has been moved or resized. */
  isMoved: boolean
  /** Whether it is being dragged or resized right now. */
  isDragging: boolean
  style: CSSProperties | undefined
  /** For the bar that it is dragged by. */
  bar: {
    onPointerDown?: (event: PointerEvent<HTMLElement>) => void
    onDoubleClick?: (event: { target: EventTarget }) => void
  }
  startResize: (edges: Edges) => (event: PointerEvent<HTMLElement>) => void
  tile: (tile: Tile) => void
  grow: (by: number) => void
  putBack: () => void
  /** The arrow keys move it. With Shift, they resize it. */
  onKeyDown: (event: KeyboardEvent) => void
}

interface Options {
  /** Whether it can go anywhere on the screen. Others stay above the footer. */
  isModal?: boolean
  /** When there is room to move it, if not whenever there is for most. */
  roomy?: string
  /** The smallest it can be made, if what is in it needs more room than most. */
  smallest?: Area
}

/** Lets someone move and resize a window, and remembers where they left it. */
export function useWindowFrame(
  name: WindowName,
  element: RefObject<HTMLElement | null>,
  { isModal = false, roomy = ROOMY, smallest = SMALLEST }: Options = {},
): WindowFrame {
  const canMove = useMedia(roomy)
  const frame = useWindowStore((state) => state.frames[name])
  const place = useWindowStore((state) => state.place)
  const save = useWindowStore((state) => state.save)
  const putBack = useWindowStore((state) => state.putBack)
  const [isDragging, setIsDragging] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  const area = useArea(isModal, canMove)
  useEffect(() => () => stop.current?.(), [])

  /** Where it is on the screen now, whether or not it has been moved. */
  function measure(): Sized {
    const now = findArea(isModal)
    const box = element.current?.getBoundingClientRect() ?? new DOMRect()
    return { x: box.x - now.x, y: box.y - now.y, width: box.width, height: box.height }
  }

  function put(next: Frame) {
    place(name, next)
    save()
  }

  /** Follows the pointer until it lets go. It listens to the page, because the pointer can leave. */
  function drag(
    event: PointerEvent<HTMLElement>,
    move: (from: { right: number; down: number }) => void,
  ) {
    if (event.button !== 0) return
    const { clientX, clientY, pointerId } = event
    // Otherwise a video that the pointer passes over would keep the events for itself.
    event.currentTarget.setPointerCapture?.(pointerId)
    let hasMoved = false
    const controller = new AbortController()
    const { signal } = controller
    function finish() {
      controller.abort()
      stop.current = null
      setIsDragging(false)
      if (hasMoved) save()
    }
    stop.current?.()
    stop.current = finish
    window.addEventListener(
      'pointermove',
      (moved) => {
        if (moved.pointerId !== pointerId) return
        const right = moved.clientX - clientX
        const down = moved.clientY - clientY
        if (!hasMoved && Math.hypot(right, down) < DRAG_AFTER) return
        if (!hasMoved) setIsDragging(true)
        hasMoved = true
        move({ right, down })
      },
      { signal },
    )
    const end = (ended: { pointerId: number }) => {
      if (ended.pointerId === pointerId) finish()
    }
    window.addEventListener('pointerup', end, { signal })
    window.addEventListener('pointercancel', end, { signal })
  }

  const shown = canMove && frame ? fitFrame(frame, area, smallest) : undefined

  return {
    canMove,
    isMoved: canMove && frame !== undefined,
    isDragging,
    style: shown && {
      position: 'fixed',
      inset: 'auto',
      left: area.x + shown.x,
      top: area.y + shown.y,
      width: shown.width,
      height: shown.height ?? 'auto',
      maxWidth: 'none',
      // Until it is resized, it never grows to fill the screen.
      maxHeight: Math.min(area.height - shown.y, shown.height ?? area.height * TALLEST),
      margin: 0,
    },
    bar: canMove
      ? {
          onPointerDown: (event) => {
            if (isButton(event.target)) return
            const start = measure()
            const height = frame?.height ?? null
            drag(event, ({ right, down }) =>
              place(
                name,
                // All of it stays in view, however tall it is.
                keepInside(
                  { ...start, x: start.x + right, y: start.y + down },
                  height,
                  findArea(isModal),
                  smallest,
                ),
              ),
            )
          },
          onDoubleClick: ({ target }) => {
            if (isButton(target)) return
            const now = measure()
            const filled = tileFrame('fill', findArea(isModal), now, smallest)
            const isFull = Math.abs(now.width - filled.width) < 2
            if (isFull) putBack(name)
            else put(filled)
          },
        }
      : {},
    startResize: (edges) => (event) => {
      event.preventDefault()
      const start = measure()
      drag(event, (by) => place(name, resizeFrame(start, edges, by, findArea(isModal), smallest)))
    },
    tile: (tile) => put(tileFrame(tile, findArea(isModal), measure(), smallest)),
    grow: (by) => put(growFrame(measure(), by, findArea(isModal), smallest)),
    putBack: () => putBack(name),
    onKeyDown: (event) => {
      const [right, down] = ARROWS[event.key] ?? [0, 0]
      if (!canMove || (right === 0 && down === 0)) return
      event.preventDefault()
      const by = { right: right * KEY_STEP, down: down * KEY_STEP }
      const start = measure()
      const now = findArea(isModal)
      if (event.shiftKey) put(resizeFrame(start, 'se', by, now, smallest))
      else {
        const moved = { ...start, x: start.x + by.right, y: start.y + by.down }
        put(keepInside(moved, frame?.height ?? null, now, smallest))
      }
    },
  }
}

const isButton = (target: EventTarget) =>
  target instanceof Element && target.closest('button, a, input, select') !== null

const ARROWS: Readonly<Record<string, readonly [right: number, down: number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/** `height` is what to remember, which is null while the window is as tall as what is in it. */
const keepInside = (moved: Sized, height: number | null, area: Area, smallest: Area): Frame => ({
  ...fitFrame(moved, area, smallest),
  height,
})

interface PlacedArea extends Area {
  x: number
  y: number
}

function findArea(isModal: boolean): PlacedArea {
  const area = isModal ? null : document.querySelector(`[${WINDOW_AREA}]`)
  const { x, y, width, height } = area?.getBoundingClientRect() ?? {
    x: 0,
    y: 0,
    width: window.innerWidth,
    height: window.innerHeight,
  }
  return { x, y, width, height }
}

/** The area, kept up to date as the browser changes size. */
function useArea(isModal: boolean, isWanted: boolean): PlacedArea {
  const [area, setArea] = useState(() => findArea(isModal))
  useEffect(() => {
    if (!isWanted) return undefined
    const update = () => setArea(findArea(isModal))
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [isModal, isWanted])
  return area
}
