import { useId, useRef, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { usePhoneStore, type PhoneStore } from '../store/phone-store.ts'
import { WINDOW } from './readable.ts'
import { HudButton } from './HudButton.tsx'
import { text } from '../text/text.ts'

/** How far one press corrects the compass, in degrees. */
const STEP = 1

/**
 * Makes the view follow the phone, and corrects its compass. Devices with no touchscreen do not show
 * it, because none of them can be pointed at the sky.
 */
export function PhoneControl() {
  const panelId = useId()
  const correctButton = useRef<HTMLButtonElement>(null)
  const {
    status,
    problem,
    isCompassPoor,
    isCorrecting,
    start,
    stop,
    setCorrecting,
    dismissProblem,
  } = usePhoneStore(useShallow(withoutReadings))

  function finishCorrecting() {
    setCorrecting(false)
    // The focus may be on something that is about to go.
    correctButton.current?.focus()
  }

  return (
    // On its side, a phone has room for this only beside the middle of the view.
    // Upside down, so that the Tab key goes from a button to what it opened above itself.
    // Escape works from anywhere inside, and is only a shortcut for "Done".
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="pointer-events-none hidden flex-col-reverse items-center gap-2 any-pointer-coarse:flex [@media(max-height:500px)]:items-start"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isCorrecting) return
        event.preventDefault()
        finishCorrecting()
      }}
    >
      <div className="flex flex-wrap justify-center gap-2">
        <HudButton className="min-h-11" onClick={status === 'off' ? start : stop}>
          {status === 'off' ? text.phone.start : text.phone.stop}
        </HudButton>
        {status === 'on' && (
          <HudButton
            ref={correctButton}
            className="min-h-11"
            aria-expanded={isCorrecting}
            aria-controls={isCorrecting ? panelId : undefined}
            onClick={() => setCorrecting(!isCorrecting)}
          >
            {text.phone.fix}
          </HudButton>
        )}
      </div>
      {isCorrecting && <CorrectionPanel id={panelId} onDone={finishCorrecting} />}
      <output className="contents">
        {isCompassPoor && !isCorrecting && (
          <Panel>
            <p>{text.phone.advice}</p>
          </Panel>
        )}
      </output>
      <div role="alert" className="contents">
        {problem && (
          <Panel>
            <p>{text.phone.problems[problem]}</p>
            <HudButton className="self-end" onClick={dismissProblem}>
              {text.close}
            </HudButton>
          </Panel>
        )}
      </div>
    </div>
  )
}

function CorrectionPanel({ id, onDone }: { id: string; onDone: () => void }) {
  const { correction, correctBy, resetCorrection } = usePhoneStore(useShallow(withoutReadings))

  return (
    <Panel id={id} label={text.phone.fix}>
      <p>{text.phone.howToFix}</p>
      <div className="flex flex-wrap items-center gap-1.5">
        <HudButton className="min-h-11 min-w-11" onClick={() => correctBy(-STEP)}>
          <span className="sr-only">{text.phone.turnLeft}</span>
          <span aria-hidden>←</span>
        </HudButton>
        <output className="min-w-16 text-center tabular-nums">{describe(correction)}</output>
        <HudButton className="min-h-11 min-w-11" onClick={() => correctBy(STEP)}>
          <span className="sr-only">{text.phone.turnRight}</span>
          <span aria-hidden>→</span>
        </HudButton>
        <HudButton className="ml-auto min-h-11" onClick={resetCorrection}>
          {text.reset}
        </HudButton>
        <HudButton className="min-h-11" onClick={onDone}>
          {text.done}
        </HudButton>
      </div>
      <p className="text-muted">{text.phone.drifting}</p>
    </Panel>
  )
}

/** The rest changes many times a second. */
const withoutReadings = (state: PhoneStore) => ({ ...state, attitude: null })

function describe(correction: number): string {
  const degrees = Math.round(Math.abs(correction))
  if (degrees === 0) return '0°'
  return correction < 0 ? text.phone.left(degrees) : text.phone.right(degrees)
}

interface PanelProps {
  id?: string
  label?: string
  children: ReactNode
}

function Panel({ id, label, children }: PanelProps) {
  return (
    <div
      id={id}
      role={label && 'group'}
      aria-label={label}
      className={`pointer-events-auto flex max-h-[60dvh] w-full max-w-sm flex-col gap-2 overflow-y-auto rounded-2xl p-4 text-sm [@media(max-height:500px)]:max-w-[38vw] ${WINDOW}`}
    >
      {children}
    </div>
  )
}
