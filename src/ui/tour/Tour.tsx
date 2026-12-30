import { useEffect, useState, type ReactNode } from 'react'
import { HAS_PLANES } from '../../data/features.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { usePhoneStore } from '../../store/phone-store.ts'
import { useTourStore } from '../../store/tour-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { text } from '../../text/text.ts'
import { Button } from '../Button.tsx'
import { Dialog } from '../Dialog.tsx'
import { PlaceChooser } from '../place/PlaceChooser.tsx'
import { TapDemo } from './TapDemo.tsx'
import { useMedia } from '../useMedia.ts'

const words = text.tour

const STEPS: readonly { title: string; Body: (props: { onDone: () => void }) => ReactNode }[] = [
  { title: words.place.title, Body: PlaceStep },
  { title: words.point.title, Body: PointStep },
  { title: words.tap.title, Body: TapStep },
]

/** Explains Gazer to someone new, or to whoever asks for it again in the settings. */
export function Tour() {
  const isOpen = useTourStore((state) => state.isOpen)
  return isOpen && <TourDialog />
}

function TourDialog() {
  const end = useTourStore((state) => state.end)
  const [step, setStep] = useState(0)
  const isLast = step === STEPS.length - 1
  const current = STEPS[step]

  // The steps are about the sky.
  useEffect(() => useViewStore.getState().choose('sky'), [])

  if (!current) return null
  const { title, Body } = current
  return (
    <Dialog
      name="tour"
      title={title}
      eyebrow={words.step(step + 1, STEPS.length)}
      // The cross and Escape skip it.
      onClose={end}
      renderFooter={(close) => (
        <>
          {!isLast && (
            <button
              type="button"
              onClick={close}
              className="mr-auto min-h-11 cursor-pointer rounded underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
            >
              {words.skip}
            </button>
          )}
          {step > 0 && (
            <Button look="other" onClick={() => setStep(step - 1)}>
              {words.back}
            </Button>
          )}
          <Button
            look={step === 0 ? 'other' : 'main'}
            onClick={() => (isLast ? close() : setStep(step + 1))}
          >
            {isLast ? words.finish : words.next}
          </Button>
        </>
      )}
    >
      <Body onDone={() => setStep(step + 1)} />
    </Dialog>
  )
}

function PlaceStep({ onDone }: { onDone: () => void }) {
  return <PlaceChooser onChosen={onDone} />
}

function PointStep() {
  const placeName = useObserverStore((state) => state.place?.name)
  const status = usePhoneStore((state) => state.status)
  const problem = usePhoneStore((state) => state.problem)
  const start = usePhoneStore((state) => state.start)
  // Without a touchscreen, it is not a phone.
  const isPhone = useMedia('(any-pointer: coarse)')

  return (
    <>
      <p>
        {placeName && `${words.place.set(placeName)} `}
        {words.point.body}
      </p>
      {isPhone && (
        <>
          <p>{words.point.phone}</p>
          {status === 'off' && (
            <Button look="other" onClick={start}>
              {text.phone.start}
            </Button>
          )}
          <output className={status === 'on' ? 'block' : 'sr-only'}>
            {status === 'on' && words.point.phoneOn}
          </output>
          <p role="alert" className="text-problem empty:hidden">
            {problem && text.phone.problems[problem]}
          </p>
        </>
      )}
    </>
  )
}

function TapStep() {
  return (
    <>
      <TapDemo />
      <p>{words.tap.body(HAS_PLANES)}</p>
      <p>{words.tap.globe}</p>
      <p>{words.tap.windows}</p>
      <p>{words.tap.keyboard}</p>
      <p>{words.tap.spot}</p>
    </>
  )
}
