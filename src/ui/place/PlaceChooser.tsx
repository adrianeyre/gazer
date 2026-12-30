import { useEffect, useRef, useState } from 'react'
import { SQUARE_WIDTH_KM } from '../../data/aircraft/grid-square.ts'
import { findDevicePlace, type PlaceProblem } from '../../data/device-place.ts'
import { HAS_PLANES } from '../../data/features.ts'
import { deviceTimeZone } from '../../data/time-zone.ts'
import { useObserverStore, type NamedPlace } from '../../store/observer-store.ts'
import { text } from '../../text/text.ts'
import { Button } from '../Button.tsx'
import { formatRange } from '../units.ts'
import { CityPicker } from './CityPicker.tsx'
import { CoordinatesForm } from './CoordinatesForm.tsx'

/** Sets the Observer's place, from the device or by hand. It asks for the location only when told to. */
export function PlaceChooser({ onChosen }: { onChosen: () => void }) {
  const locationButton = useRef<HTMLButtonElement>(null)
  const stopFinding = useRef<() => void>(() => {})
  const { place, choosePlace, forgetPlace } = useObserverStore()
  const [isFinding, setIsFinding] = useState(false)
  const [problem, setProblem] = useState<PlaceProblem | null>(null)
  const [isPicking, setIsPicking] = useState(false)
  const [wasForgotten, setWasForgotten] = useState(false)

  useEffect(() => () => stopFinding.current(), [])

  function choose(chosen: NamedPlace) {
    choosePlace(chosen)
    onChosen()
  }

  function findLocation() {
    stopFinding.current()
    setProblem(null)
    setWasForgotten(false)
    setIsFinding(true)
    stopFinding.current = findDevicePlace({
      onPlace: (found) =>
        choose({ ...found, name: text.place.yourLocation, timeZone: deviceTimeZone() }),
      onProblem: (reason) => {
        setProblem(reason)
        setIsFinding(false)
      },
    })
  }

  /** So that a late answer from the device cannot replace what someone is choosing instead. */
  function giveUpFinding() {
    stopFinding.current()
    setIsFinding(false)
    setProblem(null)
  }

  function forget() {
    giveUpFinding()
    forgetPlace()
    setWasForgotten(true)
    // The button that was pressed is about to go.
    locationButton.current?.focus()
  }

  return (
    <>
      <div className="flex flex-col gap-2">
        <p>{text.place.why}</p>
        <p>
          {HAS_PLANES
            ? text.place.privacy(formatRange(SQUARE_WIDTH_KM))
            : text.place.privacyWithoutPlanes}
        </p>
      </div>
      {place && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            {text.place.now} <strong>{place.name}</strong>
          </p>
          <Button look="other" onClick={forget}>
            {text.place.forget}
          </Button>
        </div>
      )}
      <div>
        <output className="block not-empty:mb-4">
          {wasForgotten && text.place.forgotten}
          {isFinding && text.place.finding}
        </output>
        <p role="alert" className="text-problem not-empty:mb-4">
          {problem && text.place.problems[problem]}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button ref={locationButton} onClick={findLocation}>
            {problem ? text.place.tryAgain : text.place.deviceLocation}
          </Button>
          {!isPicking && (
            <Button
              look="other"
              onClick={() => {
                giveUpFinding()
                setIsPicking(true)
              }}
            >
              {text.place.byHand}
            </Button>
          )}
        </div>
      </div>
      {isPicking && (
        <section aria-label={text.place.byHand} className="flex flex-col gap-5">
          <CityPicker onChoose={choose} />
          <CoordinatesForm onChoose={choose} />
        </section>
      )}
    </>
  )
}
