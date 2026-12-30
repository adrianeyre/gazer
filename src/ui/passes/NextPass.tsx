import { timeZoneOf } from '../../data/time-zone.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { findPasses, useSatelliteStore } from '../../store/satellite-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { text } from '../../text/text.ts'
import { HudButton } from '../HudButton.tsx'
import { useNow } from '../useNow.ts'
import { CalendarButton } from './CalendarButton.tsx'
import {
  describePath,
  describePeak,
  describeSpan,
  describeTimes,
  describeWhen,
} from './describe-pass.ts'
import { showPass } from './show-pass.ts'

/** The part of a satellite's card that says when it can next be seen. */
export function NextPass({ catalogueNumber }: { catalogueNumber: number }) {
  const place = useObserverStore((state) => state.place)
  const satellite = useSatelliteStore(({ satellites }) => satellites.get(catalogueNumber))
  const isUnavailable = useSatelliteStore((state) => state.isUnavailable)
  useSatelliteStore((state) => state.predictions)
  const isKidMode = useSettingsStore((state) => state.kidMode)
  const now = useNow()
  const title = isKidMode ? text.passes.nextForKids : text.passes.next
  if (!place || !satellite || isUnavailable) return null

  const prediction = findPasses(catalogueNumber, place, now)
  const [pass] = prediction?.passes ?? []
  const timeZone = timeZoneOf(place)
  return (
    <section aria-label={title} className="mt-3 border-t border-ink/20 pt-3">
      <h3 className="font-semibold">{title}</h3>
      {!prediction && <p>{text.passes.workingOut}</p>}
      {prediction && !pass && (
        <p>
          {prediction.until > now
            ? text.passes.noneIn(describeSpan(prediction.until, now))
            : text.passes.notKnown}
        </p>
      )}
      {pass && (
        <>
          <p>
            {isKidMode
              ? text.passes.nextIsForKids(describeWhen(pass, now, timeZone))
              : text.passes.nextIs(
                  describeWhen(pass, now, timeZone),
                  describeTimes(pass, timeZone),
                )}
          </p>
          {!isKidMode && (
            <p className="text-muted">
              {describePeak(pass, timeZone)}. {describePath(pass)}.
            </p>
          )}
          <div className="mt-2 flex flex-wrap gap-2">
            <HudButton className="min-h-11 text-sm" onClick={() => showPass(pass)}>
              {text.passes.show}
            </HudButton>
            <CalendarButton name={satellite.name} pass={pass} timeZone={timeZone} now={now} />
          </div>
        </>
      )}
    </section>
  )
}
