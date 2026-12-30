import { useEffect, useId, useRef, useState } from 'react'
import { goesPage, watchUrl } from '../../data/cameras/addresses.ts'
import type { CameraName } from '../../data/cameras/cameras.ts'
import { useCameraStore } from '../../store/camera-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useQuizStore } from '../../store/quiz-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { text } from '../../text/text.ts'
import { OutsideLink } from '../about/OutsideLink.tsx'
import { IconButton } from '../IconButton.tsx'
import { CloseIcon } from '../icons.tsx'
import { WINDOW } from '../readable.ts'
import { useFocusWhileOpen } from '../useFocusWhileOpen.ts'
import { useIsOnline } from '../useIsOnline.ts'
import { useWindowFrame } from '../window/useWindowFrame.ts'
import { ArrangeButton, ArrangeRow, ResizeHandles } from '../window/WindowControls.tsx'
import { cameraState } from './camera-state.ts'
import { GoesPicture } from './GoesPicture.tsx'
import { IssVideo } from './IssVideo.tsx'
import { OnlyNow } from './OnlyNow.tsx'
import { useCameraWords } from './useCameraWords.ts'

/** The same as `roomy` in `index.css`. On its side, a phone is wide enough to move it but not tall. */
const ROOMY = '(width >= 40rem) and (height >= 30rem)'
/** With its title, the ways to arrange it and its credit, this leaves 200 pixels for the picture. */
const SMALLEST = { width: 280, height: 440 }

/** The window of the Onboard Camera that is open, or nothing. */
export function CameraWindow() {
  const open = useCameraStore((state) => state.open)
  // Another camera takes its place, and everything in this one stops.
  return open && <Window key={open} camera={open} />
}

/**
 * It does not block the page, so the view and an open card can still be used. YouTube forbids drawing
 * anything over its player, so this is in front of everything but a dialog, which stops the video
 * first. Whatever there is to say goes above or below the picture.
 */
function Window({ camera }: { camera: CameraName }) {
  const titleId = useId()
  const arrangeId = useId()
  const element = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const body = useRef<HTMLElement>(null)
  const close = useCameraStore((state) => state.close)
  const stream = useCameraStore((state) => state.stream)
  const stoppedBy = useCameraStore((state) => state.stoppedBy)
  const hasObject = useSelectionStore((state) => state.selected !== null)
  const hasLandmark = useLandmarkStore((state) => state.picked !== null)
  // The quiz is where a card would be.
  const hasQuiz = useQuizStore(({ stage }) => stage !== 'closed')
  const hasCard = hasObject || hasLandmark || hasQuiz
  const isLive = useClockStore(({ clock }) => clock.mode === 'live')
  const isKidMode = useSettingsStore((state) => state.kidMode)
  const isOnline = useIsOnline()
  const [isArranging, setIsArranging] = useState(false)
  const frame = useWindowFrame('camera', element, { roomy: ROOMY, smallest: SMALLEST })
  const words = useCameraWords()
  const state = cameraState(camera, { isLive, isKidMode, isOnline })

  useFocusWhileOpen(heading)
  useEscapeOutside(close)

  /** YouTube wants its player in view before it starts, and the button for it is about to go. */
  function showPlayer() {
    heading.current?.focus()
    if (body.current) body.current.scrollTop = 0
  }

  let message = ''
  if (state === 'kid') message = words.notForKids
  // A picture that has loaded can stay without a connection, and says so itself.
  else if (state === 'offline' && camera === 'iss') message = words.offline
  else if (state === 'ready' && stoppedBy === 'dialog') message = words.covered

  const isSized = frame.style !== undefined && frame.style.height !== 'auto'
  // It never shrinks under what YouTube asks for, and clears the edges that resize the window.
  const picture = `mx-auto w-full min-w-[200px] min-h-[200px] shrink-0 overflow-hidden rounded-lg bg-black ${
    isSized ? 'h-[max(200px,100cqh-9rem)] aspect-auto!' : 'squat:aspect-auto! squat:h-[200px]'
  }`

  return (
    // Escape works from anywhere inside, and is only a shortcut for the button.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <div
      ref={element}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        // Otherwise it would close a card too.
        event.preventDefault()
        close()
      }}
      // The element of that name is for the ones that block the page.
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="dialog"
      aria-modal={false}
      aria-labelledby={titleId}
      style={frame.style}
      className={`camera-window pointer-events-auto relative z-30 flex max-h-[52dvh] w-full shrink-0 flex-col overflow-hidden rounded-t-2xl text-sm kid:text-base roomy:absolute roomy:bottom-full roomy:left-14 roomy:mb-2 roomy:max-h-[min(72dvh,36rem)] roomy:rounded-2xl squat:absolute squat:-bottom-4 squat:left-0 squat:max-h-[calc(100dvh-4.75rem)] squat:w-[calc(100%-21rem)] squat:max-w-md ${hasCard ? 'roomy:w-[clamp(17.5rem,100%-28.5rem,31rem)]' : 'roomy:w-[min(31rem,100%-3.5rem)]'} ${WINDOW}`}
    >
      <div
        {...frame.bar}
        className={`shrink-0 border-b border-ink/10 py-1.5 pr-1.5 pl-4 squat:py-0.5 ${frame.canMove ? 'cursor-grab touch-none select-none active:cursor-grabbing' : ''}`}
      >
        <div className="flex items-center gap-1">
          <h2
            ref={heading}
            id={titleId}
            tabIndex={-1}
            className="mr-auto min-w-0 rounded text-base leading-snug font-semibold wrap-break-word focus:outline-none"
          >
            {words.windows[camera]}
          </h2>
          <ArrangeButton
            frame={frame}
            isOpen={isArranging}
            controls={arrangeId}
            onToggle={() => setIsArranging(!isArranging)}
          />
          <IconButton name={text.close} onClick={close}>
            <CloseIcon />
          </IconButton>
        </div>
        {isArranging && frame.canMove && <ArrangeRow id={arrangeId} frame={frame} />}
      </div>
      <section
        ref={body}
        // The keyboard must be able to scroll it.
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        aria-label={words.picture}
        className={`flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink squat:p-1.5 ${isSized ? '@container-size' : ''}`}
      >
        {/* It is here even when empty, because a screen reader reads out only what changes inside it. */}
        <output className={message || state === 'scrubbed' ? '' : 'sr-only'}>
          {state === 'scrubbed' ? (
            <OnlyNow words={stoppedBy === 'clock' ? words.clockMoved : words.onlyNow} />
          ) : (
            message
          )}
        </output>
        {camera === 'iss'
          ? state === 'ready' && <IssVideo picture={picture} onPlay={showPlayer} />
          : state !== 'scrubbed' && <GoesPicture satellite={camera} picture={picture} />}
      </section>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-ink/10 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-xs text-muted squat:pt-1 squat:pb-1">
        <p>{camera === 'iss' ? words.videoCredit : words.pictureCredit}</p>
        {state !== 'kid' && (
          <OutsideLink href={camera === 'iss' ? watchUrl(stream) : goesPage(camera)}>
            {camera === 'iss' ? words.openOnYouTube : words.openAtNoaa}
          </OutsideLink>
        )}
      </div>
      <ResizeHandles frame={frame} />
    </div>
  )
}

/** Escape closes it from the view as well, unless there is a card to close first. */
function useEscapeOutside(close: () => void) {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (event.target instanceof Element && event.target.closest('dialog')) return
      const hasCard =
        useSelectionStore.getState().selected !== null ||
        useLandmarkStore.getState().picked !== null
      if (!hasCard) close()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [close])
}
