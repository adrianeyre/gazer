import { useState, type ReactNode } from 'react'
import type { VisiblePass } from '../../data/satellites/visible-passes.ts'
import { timeZoneOf } from '../../data/time-zone.ts'
import { useObserverStore, type NamedPlace } from '../../store/observer-store.ts'
import { findAllPasses, useSatelliteStore } from '../../store/satellite-store.ts'
import { Button } from '../Button.tsx'
import { Dialog } from '../Dialog.tsx'
import { nameTimeZone } from '../format-time.ts'
import { HudButton } from '../HudButton.tsx'
import { NextIcon, PassesIcon } from '../icons.tsx'
import { Switch } from '../Switch.tsx'
import { useNow } from '../useNow.ts'
import { CalendarButton } from './CalendarButton.tsx'
import {
  describePass,
  describePath,
  describePeak,
  describeSpan,
  describeTimes,
} from './describe-pass.ts'
import { ROW } from '../row.ts'
import { showPass } from './show-pass.ts'
import { text } from '../../text/text.ts'

/** How many passes show at first, and how many more each time someone asks. There can be thousands. */
const SHOWN_AT_ONCE = 20

/** Opens the list of coming Visible Passes. */
export function PassControl() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <HudButton
        isInBar
        aria-haspopup="dialog"
        aria-label={text.passes.name}
        onClick={() => setIsOpen(true)}
      >
        <PassesIcon />
        <span className="max-xl:sr-only">{text.passes.open}</span>
      </HudButton>
      {isOpen && <PassDialog onClose={() => setIsOpen(false)} />}
    </>
  )
}

function PassDialog({ onClose }: { onClose: () => void }) {
  const place = useObserverStore((state) => state.place)
  return (
    <Dialog name="passes" title={text.passes.title} onClose={onClose}>
      {(close) => (
        <>
          <p>{text.passes.intro}</p>
          {place ? (
            <PassList
              place={place}
              onChoose={(pass) => {
                // First, so that the focus goes back to the button, and from there to the card.
                close()
                showPass(pass)
              }}
            />
          ) : (
            <p>{text.passes.needsPlace}</p>
          )}
        </>
      )}
    </Dialog>
  )
}

interface ListProps {
  place: NamedPlace
  onChoose: (pass: VisiblePass) => void
}

function PassList({ place, onChoose }: ListProps) {
  const now = useNow()
  const satellites = useSatelliteStore((state) => state.satellites)
  const isUnavailable = useSatelliteStore((state) => state.isUnavailable)
  const hasStopped = useSatelliteStore((state) => state.hasStopped)
  useSatelliteStore((state) => state.predictions)
  const [areStationsOnly, setAreStationsOnly] = useState(false)
  const [most, setMost] = useState(SHOWN_AT_ONCE)

  const timeZone = timeZoneOf(place)
  const found = findAllPasses(place, { areStationsOnly, now })
  const isReady = satellites.size > 0 && found?.isDone === true
  const passes = isReady ? found.passes : []

  function describeState(): ReactNode {
    // It may be the worker that has failed, which leaves the satellites without any passes.
    if (hasStopped) return text.satellites.stopped
    if (isUnavailable) return text.satellites.unavailable
    if (satellites.size === 0) return text.passes.loading
    if (!isReady) return text.passes.working
    if (found.until <= now) {
      return text.passes.tooOld
    }
    const span = describeSpan(found.until, now)
    if (passes.length === 0) return text.passes.none(span)
    return text.passes.found(passes.length, span)
  }

  return (
    <>
      <Switch
        className="-my-1"
        name={text.passes.stationsOnly}
        isOn={areStationsOnly}
        onToggle={() => {
          setAreStationsOnly(!areStationsOnly)
          setMost(SHOWN_AT_ONCE)
        }}
      />
      <div className="text-sm text-muted">
        <output className="block">{describeState()}</output>
        <p>{text.time.zone(nameTimeZone(new Date(now), timeZone))}</p>
      </div>
      {passes.length > 0 && (
        <ul className="-mx-3 flex flex-col gap-1">
          {passes.slice(0, most).map((pass) => {
            const name = satellites.get(pass.catalogueNumber)?.name ?? text.passes.aSatellite
            return (
              <li
                key={`${pass.catalogueNumber}:${pass.peak.time}`}
                className="flex flex-col items-start gap-1 pb-2 [&>:not(:first-child)]:ml-3"
              >
                <button type="button" onClick={() => onChoose(pass)} className={ROW}>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {describePass(name, pass, now, timeZone)}
                    </span>
                    <span className="block text-sm text-muted">
                      {describeTimes(pass, timeZone)}. {describePeak(pass, timeZone)}.{' '}
                      {describePath(pass)}.
                    </span>
                  </span>
                  <NextIcon className="text-muted" />
                </button>
                <CalendarButton name={name} pass={pass} timeZone={timeZone} now={now} />
              </li>
            )
          })}
        </ul>
      )}
      {passes.length > most && (
        <Button look="other" onClick={() => setMost(most + SHOWN_AT_ONCE)}>
          {text.passes.more}
        </Button>
      )}
    </>
  )
}
