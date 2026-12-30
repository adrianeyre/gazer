import { useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { useCameraStore } from '../../store/camera-store.ts'
import { text } from '../../text/text.ts'
import { IconButton } from '../IconButton.tsx'
import { CloseIcon, FillIcon } from '../icons.tsx'
import { WINDOW } from '../readable.ts'
import { useFocusWhileOpen } from '../useFocusWhileOpen.ts'
import { useWindowFrame } from '../window/useWindowFrame.ts'
import { ArrangeButton, ArrangeRow, ResizeHandles } from '../window/WindowControls.tsx'

/** How far down a swipe must go to close the card, in pixels. */
const CLOSE_AFTER = 70

interface Props {
  title: string
  kind: string
  icon: ReactNode
  /** Whether it can take more of the height, where there is less behind it to see. */
  isTall?: boolean
  onClose: () => void
  /** The buttons under its title. */
  actions?: ReactNode
  /** What scrolls. */
  children: ReactNode
}

/**
 * The window that every card is in. It takes the focus while it is open, closes with Escape, and can
 * be moved and resized, or is a sheet along the bottom of a phone.
 */
export function CardFrame({
  title,
  kind,
  icon,
  isTall: canBeTall = false,
  onClose,
  actions,
  children,
}: Props) {
  const titleId = useId()
  const card = useRef<HTMLElement>(null)
  useFocusWhileOpen(card)
  useEscape(onClose)
  const { offset, height, toggleHeight, ...swipe } = useSheet(card, onClose)
  // A phone has room for both only if one is a title. Making the card taller brings the rest back.
  const isTitleOnly = useCameraStore((state) => state.open !== null) && height === null
  const arrangeId = useId()
  const [isArranging, setIsArranging] = useState(false)
  const frame = useWindowFrame('card', card)

  return (
    <section
      ref={card}
      data-card
      aria-labelledby={titleId}
      tabIndex={-1}
      style={
        frame.style ?? {
          ...(offset > 0 && { transform: `translateY(${offset}px)` }),
          ...(height !== null && { height, maxHeight: '88dvh' }),
        }
      }
      className={`pointer-events-auto flex max-h-[42dvh] min-h-0 w-full flex-col ${height === null ? '' : 'max-sm:relative max-sm:z-20'} overflow-hidden rounded-t-2xl focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink sm:absolute sm:right-0 sm:bottom-0 ${canBeTall ? 'sm:max-h-[72dvh]' : 'sm:max-h-[60dvh]'} sm:w-80 sm:rounded-2xl lg:w-96 kid:max-h-[48dvh] ${WINDOW}`}
    >
      <div
        className={`shrink-0 touch-none px-4 pt-2 pb-2 select-none sm:pt-3 ${frame.canMove ? 'cursor-grab active:cursor-grabbing' : ''}`}
        {...(frame.canMove ? frame.bar : swipe)}
      >
        <div aria-hidden className="mx-auto mb-2 h-1 w-10 rounded-full bg-ink/40 sm:hidden" />
        <div className="flex items-start gap-3">
          <span className="grid min-h-10 min-w-10 shrink-0 place-items-center rounded-lg bg-ink/10 cramped:hidden">
            {icon}
          </span>
          <div className="mr-auto min-w-0">
            <h2 id={titleId} className="text-lg leading-snug font-semibold wrap-break-word">
              {title}
            </h2>
            <p className="text-sm text-muted">{kind}</p>
          </div>
          <div className="-mr-1.5 flex shrink-0">
            <ArrangeButton
              frame={frame}
              isOpen={isArranging}
              controls={arrangeId}
              onToggle={() => setIsArranging(!isArranging)}
            />
            {!frame.canMove && (
              // A finger can drag the sheet taller. This does the same with one press.
              <IconButton
                className="cramped:hidden"
                name={height === null ? text.card.taller : text.card.shorter}
                onClick={toggleHeight}
              >
                <FillIcon />
              </IconButton>
            )}
            <IconButton name={text.close} onClick={onClose}>
              <CloseIcon />
            </IconButton>
          </div>
        </div>
        {isArranging && frame.canMove && <ArrangeRow id={arrangeId} frame={frame} />}
      </div>
      <div
        className={`flex shrink-0 flex-wrap items-center gap-2 px-4 pb-3 empty:hidden ${isTitleOnly ? 'max-sm:hidden' : ''}`}
      >
        {actions}
      </div>
      <section
        // It scrolls when text is large, so the keyboard must be able to reach it.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        aria-label={text.card.details}
        className={`min-h-0 flex-1 overflow-y-auto border-t border-ink/10 px-4 pt-3 pb-4 text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink kid:text-base ${isTitleOnly ? 'max-sm:hidden' : ''}`}
      >
        {children}
      </section>
      <ResizeHandles frame={frame} />
    </section>
  )
}

/** Escape closes the card from anywhere, unless something in front of it uses the key first. */
function useEscape(close: () => void) {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (event.target instanceof Element && event.target.closest('dialog')) return
      // Otherwise it would close an Onboard Camera too, or a list that this opens again.
      event.preventDefault()
      close()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [close])
}

/** How tall the sheet on a phone can be dragged, next to the height of the screen. */
const TALLEST = 0.88
const tallest = () => window.innerHeight * TALLEST
const isTall = (height: number, usual: number) => height > usual + 24

/** On a phone, the card is a sheet. Dragging it up makes it taller, and dragging it down closes it. */
function useSheet(card: { current: HTMLElement | null }, close: () => void) {
  const start = useRef<{ y: number; height: number; isTall: boolean } | null>(null)
  /** How tall it is before anyone changes that. */
  const usual = useRef(0)
  const [offset, setOffset] = useState(0)
  const [height, setHeight] = useState<number | null>(null)

  function measure(): number {
    const now = card.current?.getBoundingClientRect().height ?? 0
    if (height === null) usual.current = now
    return now
  }

  function end() {
    start.current = null
    setOffset(0)
    if (height !== null && !isTall(height, usual.current)) setHeight(null)
  }

  return {
    offset,
    height,
    toggleHeight: () => {
      measure()
      setHeight(height === null ? tallest() : null)
    },
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      // The buttons need their own taps.
      if (event.target instanceof Element && event.target.closest('button')) return
      start.current = { y: event.clientY, height: measure(), isTall: height !== null }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove: ({ clientY }: PointerEvent) => {
      if (!start.current) return
      const down = clientY - start.current.y
      if (down < 0 || start.current.isTall) {
        const wanted = start.current.height - down
        setHeight(Math.min(tallest(), Math.max(usual.current, wanted)))
        setOffset(Math.max(0, usual.current - wanted))
      } else {
        setOffset(down)
      }
    },
    onPointerUp: ({ clientY }: PointerEvent) => {
      const { current } = start
      const down = current ? clientY - current.y - (current.height - usual.current) : 0
      end()
      if (down > CLOSE_AFTER) close()
    },
    onPointerCancel: end,
  }
}
