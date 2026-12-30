import type { Edges, Tile } from '../../store/window-store.ts'
import { text } from '../../text/text.ts'
import { IconButton } from '../IconButton.tsx'
import {
  ArrangeIcon,
  FillIcon,
  MinusIcon,
  PlusIcon,
  ResetIcon,
  SquareHalfIcon,
  SquareIcon,
  type Icon,
} from '../icons.tsx'
import type { WindowFrame } from './useWindowFrame.ts'

const words = text.windows
/** How much one press makes a window larger or smaller, in pixels. */
const GROW_STEP = 80

/** Opens the row of ways to arrange the window. It is only there where a window can be moved. */
export function ArrangeButton({
  frame,
  isOpen,
  controls,
  onToggle,
}: {
  frame: WindowFrame
  isOpen: boolean
  controls: string
  onToggle: () => void
}) {
  if (!frame.canMove) return null
  return (
    <IconButton
      name={words.arrange}
      aria-expanded={isOpen}
      aria-controls={isOpen ? controls : undefined}
      onClick={onToggle}
      onKeyDown={frame.onKeyDown}
    >
      <ArrangeIcon />
    </IconButton>
  )
}

const TILES: readonly (readonly [tile: Tile, picture: Icon, look?: string])[] = [
  ['left', SquareHalfIcon, '-scale-x-100'],
  ['middle', SquareIcon],
  ['right', SquareHalfIcon],
  ['fill', FillIcon],
]

/** Everything that dragging can do to a window, with one press each. */
export function ArrangeRow({ id, frame }: { id: string; frame: WindowFrame }) {
  return (
    // The arrow keys work on any of the buttons in it.
    // oxlint-disable-next-line jsx-a11y/interactive-supports-focus
    <div
      id={id}
      role="toolbar"
      aria-label={words.arrange}
      onKeyDown={frame.onKeyDown}
      className="flex flex-wrap items-center gap-1 pt-2"
    >
      {TILES.map(([tile, Picture, look]) => (
        <IconButton key={tile} name={words.tiles[tile]} onClick={() => frame.tile(tile)}>
          <Picture {...(look && { className: look })} />
        </IconButton>
      ))}
      <IconButton name={words.smaller} onClick={() => frame.grow(-GROW_STEP)}>
        <MinusIcon />
      </IconButton>
      <IconButton name={words.larger} onClick={() => frame.grow(GROW_STEP)}>
        <PlusIcon />
      </IconButton>
      <IconButton name={words.putBack} onClick={frame.putBack}>
        <ResetIcon />
      </IconButton>
      <p className="w-full px-1 text-xs text-muted">{words.keys}</p>
    </div>
  )
}

const HANDLES: readonly (readonly [edges: Edges, place: string])[] = [
  ['n', 'inset-x-3 top-0 h-1.5 cursor-ns-resize'],
  ['s', 'inset-x-3 bottom-0 h-1.5 cursor-ns-resize'],
  ['w', 'inset-y-3 left-0 w-1.5 cursor-ew-resize'],
  ['e', 'inset-y-3 right-0 w-1.5 cursor-ew-resize'],
  ['nw', 'top-0 left-0 size-4 cursor-nwse-resize'],
  ['ne', 'top-0 right-0 size-4 cursor-nesw-resize'],
  ['sw', 'bottom-0 left-0 size-4 cursor-nesw-resize'],
  ['se', 'right-0 bottom-0 size-6 cursor-nwse-resize'],
]

/** The edges and corners to resize a window by. The row above does the same without dragging. */
export function ResizeHandles({ frame }: { frame: WindowFrame }) {
  if (!frame.canMove) return null
  return (
    <div aria-hidden className="contents">
      {HANDLES.map(([edges, place]) => (
        <div
          key={edges}
          data-resize={edges}
          onPointerDown={frame.startResize(edges)}
          className={`absolute z-10 touch-none ${place}`}
        />
      ))}
      <svg
        viewBox="0 0 10 10"
        className="pointer-events-none absolute right-1 bottom-1 z-10 size-2.5 stroke-muted"
      >
        <path d="M9 3 3 9M9 7 7 9" strokeLinecap="round" />
      </svg>
    </div>
  )
}
