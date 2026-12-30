import { useEffect, useId, useRef, useState } from 'react'
import { formatDirection } from '../card/describe-object.ts'
import { timeZoneOf } from '../../data/time-zone.ts'
import { keyOf, type SkyObject } from '../../scene/sky-object.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useObserverStore, type NamedPlace } from '../../store/observer-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { isKidMode } from '../../store/settings-store.ts'
import { text } from '../../text/text.ts'
import { announceAircraft, type AircraftState } from '../aircraft-status.ts'
import { Button } from '../Button.tsx'
import { Dialog } from '../Dialog.tsx'
import { formatDate, formatHours } from '../format-time.ts'
import { NextIcon } from '../icons.tsx'
import { ROW } from '../row.ts'
import { showObject } from '../search/show-object.ts'
import { formatDistance } from '../units.ts'
import { useAircraftState } from '../useAircraftState.ts'
import {
  GROUPS,
  listOverhead,
  updateList,
  type Group,
  type Listed,
  type SkyList,
} from './list-overhead.ts'

/** How many of each group show at first, and how many more each time someone asks. */
const SHOWN_AT_ONCE = 20

/** Often enough to stay true, and seldom enough to read. */
export const UPDATE_EVERY_MS = 5000

const words = text.list

/** Everything Overhead, in words, as another way to use the sky. */
export function SkyListDialog({ onClose }: { onClose: () => void }) {
  const place = useObserverStore((state) => state.place)
  return (
    <Dialog name="list" title={words.title} onClose={onClose}>
      {(close) =>
        place ? (
          <Groups
            place={place}
            onChoose={(object) => {
              // First, so that the focus goes back to the button, and from there to the card.
              close()
              showObject(object)
            }}
          />
        ) : (
          <p>{words.needsPlace}</p>
        )
      }
    </Dialog>
  )
}

const AT_FIRST: Record<Group, number> = {
  solarSystem: SHOWN_AT_ONCE,
  aircraft: SHOWN_AT_ONCE,
  satellites: SHOWN_AT_ONCE,
  constellations: SHOWN_AT_ONCE,
  stars: SHOWN_AT_ONCE,
}

interface GroupsProps {
  place: NamedPlace
  onChoose: (object: SkyObject) => void
}

function Groups({ place, onChoose }: GroupsProps) {
  const [shown, setShown] = useState(AT_FIRST)
  const list = useSkyList(place, shown)
  const isLive = useClockStore(({ clock }) => clock.mode === 'live')
  const time = useClockStore((state) => state.time)
  const when = isLive ? words.now : words.at(formatTime(time, timeZoneOf(place)))
  const groups = GROUPS.filter((group) => list[group])

  return (
    <>
      <div className="text-sm text-muted">
        <p>{words.intro(when, place.name)}</p>
        <p>{words.filters}</p>
      </div>
      {groups.map((group) => (
        <GroupList
          key={group}
          group={group}
          listed={list[group] ?? []}
          most={shown[group]}
          onMore={() => setShown({ ...shown, [group]: shown[group] + SHOWN_AT_ONCE })}
          onChoose={onChoose}
        />
      ))}
    </>
  )
}

/** The list, brought up to date every few seconds without moving what someone may be reading. */
function useSkyList(place: NamedPlace, shown: Record<Group, number>): SkyList {
  const layers = useLayerStore()
  const [list, setList] = useState(() => listOverhead(place, currentTime(), layers))
  const hasSatellites = (list.satellites?.length ?? 0) > 0
  // The worker needs a moment to find the first ones.
  const answers = useSatelliteStore((state) => (hasSatellites ? 0 : state.answers))
  const hasPlanes = (list.aircraft?.length ?? 0) > 0
  const firstPlanesAt = useAircraftStore((state) => (hasPlanes ? null : state.answeredAt))

  useEffect(() => {
    const update = () =>
      setList((before) => updateList(before, listOverhead(place, currentTime(), layers), shown))
    update()
    const timer = setInterval(update, UPDATE_EVERY_MS)
    return () => clearInterval(timer)
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- each answer is a reason to look again
  }, [place, layers, shown, answers, firstPlanesAt])

  return list
}

interface GroupProps {
  group: Group
  listed: readonly Listed[]
  most: number
  onMore: () => void
  onChoose: (object: SkyObject) => void
}

function GroupList({ group, listed, most, onMore, onChoose }: GroupProps) {
  const headingId = useId()
  const items = useRef<HTMLUListElement>(null)
  const missing = useMissing(group)
  /** Where to go on reading from, once more have been added. */
  const [focusAt, setFocusAt] = useState<number | null>(null)

  useEffect(() => {
    if (focusAt === null) return
    items.current?.querySelectorAll('button')[focusAt]?.focus()
  }, [focusAt])

  const count = listed.filter(({ isGone }) => !isGone).length
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-2">
      <h3 id={headingId} className="text-lg font-semibold">
        {words.groups[group]} <span className="font-sans font-normal text-muted">({count})</span>
      </h3>
      {group === 'aircraft' && listed.length > 0 && (
        <p className="text-sm text-muted">{words.planesNote}</p>
      )}
      {count === 0 && (missing ?? listed.length === 0) && <p>{missing ?? words.none}</p>}
      {listed.length > 0 && (
        <ul ref={items} className="-mx-3 flex flex-col">
          {listed.slice(0, most).map((one) => (
            <li key={keyOf(one.object)}>
              <button
                type="button"
                onClick={() => onChoose(one.object)}
                className={`${ROW} kid:min-h-14 kid:text-lg`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold wrap-break-word">{one.name}</span>{' '}
                  <span className="block text-sm text-muted kid:text-base">
                    {describe(one, missing !== null)}
                  </span>
                </span>
                <NextIcon className="text-muted" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {listed.length > most && (
        <Button
          look="other"
          onClick={() => {
            setFocusAt(most)
            onMore()
          }}
        >
          {words.more(words.groups[group])}
        </Button>
      )}
    </section>
  )
}

/** Whether a plane that is not there has really gone. */
const hasPlanesToTrust = (state: AircraftState) => state === 'none' || state === 'showing'

/** Why a group is empty, if it is not simply that none are Overhead. */
function useMissing(group: Group): string | null {
  const aircraft = useAircraftState(false)
  const areSatellitesOut = useSatelliteStore((state) => state.isUnavailable)
  const haveSatellitesStopped = useSatelliteStore((state) => state.hasStopped)
  const areSatellitesLoading = useSatelliteStore((state) => state.satellites.size === 0)
  if (group === 'aircraft' && aircraft && !hasPlanesToTrust(aircraft.state)) {
    return announceAircraft(aircraft.state, aircraft.situation) || text.status.looking
  }
  if (group === 'satellites') {
    if (haveSatellitesStopped) return text.satellites.stopped
    if (areSatellitesOut) return text.satellites.unavailable
    if (areSatellitesLoading) return text.passes.loading
  }
  return null
}

const formatTime = (time: Date, zone: string) =>
  text.times.dateAndTime(formatDate(time, zone), formatHours(time, zone))

/** `isMissing` is whether the group has stopped working, so that nobody knows if this has set. */
function describe(
  { direction, visibility, distanceKm, isGone }: Listed,
  isMissing: boolean,
): string {
  if (isGone) return isMissing ? words.lost : words.gone
  const reasons = isKidMode() ? text.notVisibleForKids : text.notVisible
  const parts = [
    formatDirection(direction),
    distanceKm === undefined ? null : words.away(formatDistance(distanceKm)),
    visibility && (visibility.isVisible ? words.visible : reasons[visibility.reason]),
  ]
  return parts.filter((part) => part !== null).join('. ')
}
