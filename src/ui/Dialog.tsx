import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useCameraStore } from '../store/camera-store.ts'
import type { WindowName } from '../store/window-store.ts'
import { text } from '../text/text.ts'
import { Button } from './Button.tsx'
import { IconButton } from './IconButton.tsx'
import { CloseIcon } from './icons.tsx'
import { WINDOW } from './readable.ts'
import { useWindowFrame } from './window/useWindowFrame.ts'
import { ArrangeButton, ArrangeRow, ResizeHandles } from './window/WindowControls.tsx'

const PLACES = {
  /** A sheet along the bottom of a phone, within reach of a thumb. */
  bottom: 'mt-auto mb-0 rounded-t-2xl sm:mb-auto sm:rounded-2xl',
  /** So that a phone's keyboard does not cover what is under a text box. */
  top: 'mt-0 rounded-b-2xl sm:mt-24 sm:rounded-2xl',
}

const WIDTHS = {
  usual: 'max-w-lg',
  /** For long reading, and for more choices side by side. */
  wide: 'max-w-3xl',
  /** For a list of sections beside what is in them, with each row on one line. */
  widest: 'max-w-4xl',
}

/** Something inside with this takes the focus as the dialog opens. Otherwise, its title does. */
const FIRST_FOCUS = '[data-first-focus]'

interface Props {
  /** What its place and size are remembered by. */
  name: WindowName
  title: string
  /** A line above the title. */
  eyebrow?: string
  /** What the button at the bottom says, unless there is a `renderFooter`. */
  closeLabel?: string
  /** The buttons at the bottom, in place of the one that closes it. */
  renderFooter?: (close: () => void) => ReactNode
  at?: keyof typeof PLACES
  width?: keyof typeof WIDTHS
  /** Closing the dialog, and not only removing it, gives the focus back to where it was. */
  children: ReactNode | ((close: () => void) => ReactNode)
  onClose: () => void
}

/**
 * A dialog in front of everything else. Every one has the same three parts: a header with the title and
 * a cross, a body that scrolls if it must, and a footer with the buttons. The header and the footer
 * always stay in view. Escape closes it too. With room, it can be moved by its header and resized by
 * its edges, or by the buttons under its title, and it opens there the next time.
 */
export function Dialog({
  name,
  title,
  eyebrow,
  closeLabel = text.close,
  renderFooter,
  at = 'bottom',
  width = 'usual',
  children,
  onClose,
}: Props) {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const arrangeId = useId()
  const [isArranging, setIsArranging] = useState(false)
  const frame = useWindowFrame(name, dialog, { isModal: true })
  const close = () => dialog.current?.close()

  useEffect(() => {
    // It covers the whole page, and YouTube forbids covering its player.
    useCameraStore.getState().stop('dialog')
    // React runs this twice in development, and a dialog must not be opened twice.
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])
  // A new title means new content, as in the tour, so a screen reader starts again from there.
  useEffect(() => {
    const first = dialog.current?.querySelector<HTMLElement>(FIRST_FOCUS) ?? heading.current
    first?.focus({ preventScroll: true })
    if (body.current) body.current.scrollTop = 0
    // It can be a long way down a list that someone has come back to.
    if (first !== heading.current) first?.scrollIntoView?.({ block: 'nearest' })
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- it is why, though it is not used
  }, [title])

  return (
    // It is inside the controls over the sky, which let touches through unless told otherwise.
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      style={frame.style}
      className={`pointer-events-auto mx-auto max-h-[90dvh] w-full flex-col overflow-hidden text-base backdrop:bg-black/40 open:flex ${WINDOW} ${WIDTHS[width]} ${PLACES[at]}`}
    >
      <div
        {...frame.bar}
        className={`shrink-0 border-b border-ink/10 py-2.5 pr-2.5 pl-5 cramped:px-4 cramped:py-2 ${frame.canMove ? 'cursor-grab touch-none select-none active:cursor-grabbing' : ''}`}
      >
        <div className="flex items-center gap-1">
          <div className="mr-auto min-w-0">
            {eyebrow && <p className="text-sm text-muted">{eyebrow}</p>}
            <h2
              ref={heading}
              id={titleId}
              tabIndex={-1}
              className="text-lg leading-snug font-semibold wrap-break-word focus:outline-none"
            >
              {title}
            </h2>
          </div>
          <ArrangeButton
            frame={frame}
            isOpen={isArranging}
            controls={arrangeId}
            onToggle={() => setIsArranging(!isArranging)}
          />
          <IconButton name={text.closeDialog} onClick={close}>
            <CloseIcon />
          </IconButton>
        </div>
        {isArranging && frame.canMove && <ArrangeRow id={arrangeId} frame={frame} />}
      </div>
      <div
        ref={body}
        // The keyboard must be able to scroll it, even where there is nothing in it to press.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- none of those tags is for this
        role="group"
        aria-labelledby={titleId}
        className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-4 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ink cramped:px-4 cramped:py-3"
      >
        {/* oxlint-disable-next-line react/refs -- it is only for pressing something, not for drawing */}
        {typeof children === 'function' ? children(close) : children}
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-ink/10 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] cramped:gap-2 cramped:px-4">
        {/* oxlint-disable-next-line react/refs -- as above */}
        {renderFooter ? renderFooter(close) : <Button onClick={close}>{closeLabel}</Button>}
      </div>
      <ResizeHandles frame={frame} />
    </dialog>
  )
}
