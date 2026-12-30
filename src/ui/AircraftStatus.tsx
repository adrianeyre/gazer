import { adsbdb } from '../data/aircraft/adsbdb.ts'
import { avioAdsb } from '../data/aircraft/avioadsb.ts'
import { HAS_PLANES, HAS_ROUTES } from '../data/features.ts'
import { GLOBE_RANGE_KM } from '../scene/globe/globe-objects.ts'
import { useAircraftStore } from '../store/aircraft-store.ts'
import { useSatelliteStore } from '../store/satellite-store.ts'
import { useViewStore } from '../store/view-store.ts'
import {
  announceAircraft,
  formatAgo,
  formatTime,
  type AircraftSituation,
  type AircraftState,
} from './aircraft-status.ts'
import { HudDisclosure } from './HudDisclosure.tsx'
import { PlaneIcon } from './icons.tsx'
import { WINDOW } from './readable.ts'
import { useAircraftState } from './useAircraftState.ts'
import { text } from '../text/text.ts'
import { SKY_VIEW_RANGE_KM } from '../data/aircraft/grid-square.ts'
import { formatRange } from './units.ts'

const MINUTE_MS = 60_000

/** Says whether aircraft are showing and if not, why. Pressing it shows how fresh the data is. */
export function AircraftStatus() {
  const isGlobe = useViewStore(({ view }) => view === 'globe')
  const aircraft = useAircraftState(isGlobe)

  // The dialog for choosing a place is asking for one already.
  if (!aircraft) return null
  const { state, shown, situation } = aircraft

  return (
    <div className="flex flex-wrap items-start gap-2">
      <HudDisclosure
        label={
          <>
            <PlaneIcon className="text-muted cramped:hidden" />
            <span>
              <span className="sr-only">{text.status.label}</span>{' '}
              {summarise(state, situation, shown)}
            </span>
          </>
        }
      >
        {(id) => (
          <StatusPanel id={id} explanation={EXPLANATIONS[state](situation)} now={situation.now} />
        )}
      </HudDisclosure>
      {/* Its words change only with the state, so that a screen reader does not read every update. */}
      <output className="sr-only">{announceAircraft(state, situation)}</output>
    </div>
  )
}

const { explain: EXPLAIN } = text.status

/** In the Globe View, planes need not be Overhead. */
const EXPLANATIONS: Record<AircraftState, (situation: AircraftSituation) => string> = {
  'not-offered': () => EXPLAIN.notOffered,
  'offline-without-planes': () => EXPLAIN.offlineWithoutPlanes,
  scrubbed: () => EXPLAIN.scrubbed,
  'switched-off': () => EXPLAIN.switchedOff,
  offline: () => EXPLAIN.offline,
  'used-up': ({ retryAt }) => EXPLAIN.usedUp(formatTime(retryAt)),
  unavailable: ({ retryAt, now }) =>
    EXPLAIN.unavailable(
      retryAt - now > MINUTE_MS ? EXPLAIN.at(formatTime(retryAt)) : EXPLAIN.withinAMinute,
    ),
  delayed: () => EXPLAIN.delayed,
  none: ({ isGlobe }) =>
    isGlobe
      ? EXPLAIN.noneInRange(formatRange(GLOBE_RANGE_KM))
      : EXPLAIN.none(formatRange(SKY_VIEW_RANGE_KM)),
  showing: ({ isGlobe }) =>
    isGlobe
      ? EXPLAIN.showingInRange(formatRange(GLOBE_RANGE_KM))
      : EXPLAIN.showing(formatRange(SKY_VIEW_RANGE_KM)),
  looking: () => EXPLAIN.looking,
}

function summarise(state: AircraftState, situation: AircraftSituation, shown: number): string {
  if (state === 'looking') return text.status.looking
  if (state !== 'showing') return announceAircraft(state, situation)
  return situation.isGlobe ? text.status.inRange(shown) : text.status.overhead(shown)
}

const LINK =
  'underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

interface PanelProps {
  id: string
  explanation: string
  now: number
}

function StatusPanel({ id, explanation, now }: PanelProps) {
  const { quotaRemaining, lastFetchedAt } = useAircraftStore()
  // If the groups differ, the older one says more about how fresh the satellites are.
  const downloadTimes = Object.values(useSatelliteStore((state) => state.fetchedAt))

  return (
    <section
      id={id}
      aria-label={text.status.panel}
      className={`pointer-events-auto absolute top-full left-0 mt-3 flex max-h-[60dvh] w-[min(24rem,100vw-2rem)] flex-col gap-3 overflow-y-auto rounded-2xl p-4 text-sm ${WINDOW}`}
    >
      <p>{explanation}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 tabular-nums [&>dt]:text-muted">
        {HAS_PLANES && (
          <>
            <dt>{text.status.planeSource}</dt>
            <dd>
              <a className={LINK} href="https://avioadsb.org" target="_blank" rel="noreferrer">
                {avioAdsb.name}
              </a>
              {text.status.under}
              <a
                className={LINK}
                href="https://creativecommons.org/licenses/by-nc/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                CC BY-NC 4.0
              </a>
            </dd>
            {HAS_ROUTES && (
              <>
                <dt>{text.status.airlines}</dt>
                <dd>
                  <a
                    className={LINK}
                    href="https://www.adsbdb.com"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {adsbdb.name}
                  </a>
                  {text.status.airlinesNote}
                </dd>
              </>
            )}
            <dt>{text.status.requestsLeft}</dt>
            <dd>{quotaRemaining ?? text.status.notKnown}</dd>
            <dt>{text.status.lastUpdate}</dt>
            <dd>{lastFetchedAt === null ? text.status.noneYet : formatAgo(lastFetchedAt, now)}</dd>
          </>
        )}
        <dt>{text.status.orbitalData}</dt>
        <dd>
          <a className={LINK} href="https://celestrak.org" target="_blank" rel="noreferrer">
            {text.status.orbitalSource}
          </a>
          {downloadTimes.length === 0
            ? text.status.notDownloaded
            : text.status.downloaded(formatAgo(Math.min(...downloadTimes), now))}
        </dd>
      </dl>
    </section>
  )
}
