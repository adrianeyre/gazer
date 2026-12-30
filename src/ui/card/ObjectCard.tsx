import { Suspense, useEffect } from 'react'
import { flyTo } from '../../scene/detail/DetailMover.tsx'
import { chooseAircraft } from '../../scene/detail/aircraft-models.ts'
import { findDetailAircraft } from '../../scene/detail/aircraft-scene.ts'
import { chooseModel } from '../../scene/detail/satellite-models.ts'
import { fillWith } from '../../scene/fill-view.ts'
import { keyOf, type SkyObject } from '../../scene/sky-object.ts'
import { useAimStore, useIsFollowing } from '../../store/aim-store.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { toDetailObject } from '../../store/detail-store.ts'
import { lookUpRoute, useRouteStore } from '../../store/route-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { text } from '../../text/text.ts'
import { OutsideLink } from '../about/OutsideLink.tsx'
import { Button } from '../Button.tsx'
import {
  ConstellationIcon,
  FlyIcon,
  GlobeIcon,
  PlaneIcon,
  SatelliteIcon,
  SolarIcon,
  StarIcon,
  ZoomInIcon,
  ZoomOutIcon,
  type Icon,
} from '../icons.tsx'
import { loadLater } from '../load-later.ts'
import { NextPass } from '../passes/NextPass.tsx'
import { CameraButton } from '../cameras/CameraButton.tsx'
import { canSpot } from '../spotted/to-spotted.ts'
import { SpotButton } from '../spotted/SpotButton.tsx'
import { CardFrame } from './CardFrame.tsx'
import { describeObject } from './describe-object.ts'
import { Facts } from './Facts.tsx'
import { nameInSentence } from './name-in-sentence.ts'

const Learn = loadLater(() => import('./Learn.tsx'))

const ICONS: Readonly<Record<SkyObject['kind'], Icon>> = {
  aircraft: PlaneIcon,
  satellite: SatelliteIcon,
  body: SolarIcon,
  earth: GlobeIcon,
  star: StarIcon,
  constellation: ConstellationIcon,
}

/** For whoever comes back from the Object Detail View, to put the focus where it was. */
export const FLY_BUTTON = 'fly-button'

/** The card of the Sky Object that is picked out, or nothing. */
export function ObjectCard() {
  const selected = useSelectionStore((state) => state.selected)
  return selected && <Card key={keyOf(selected)} object={selected} />
}

function Card({ object }: { object: SkyObject }) {
  const clear = useSelectionStore((state) => state.clear)
  const place = useObserverStore((state) => state.place)
  useClockStore((state) => state.time)
  const isLive = useClockStore(({ clock }) => clock.mode === 'live')
  const isFollowing = useIsFollowing()
  // What the card says comes from these too, so it must keep up with them.
  useAircraftStore((state) => state.tracks)
  useSatelliteStore((state) => state.answers)
  const hasRoute = useUsualRoute(object)
  const view = useViewStore((state) => state.view)
  // So do the units and Kid mode.
  const isKidMode = useSettingsStore((state) => state.kidMode)
  useSettingsStore((state) => state.units)
  const destination = view === 'detail' ? null : toDetailObject(object)
  // The clock's own time can be a second old. When time runs fast that is hours away, and asking where
  // satellites were then would make the tracker forget where they are now.
  const description = describeObject(object, place, currentTime())
  const { title, kind, note, details, canFollow } = description

  useEffect(() => {
    // The button that was pressed to come back has gone.
    if (
      view !== 'detail' &&
      useViewStore.getState().isBack &&
      document.activeElement === document.body
    ) {
      document.getElementById(FLY_BUTTON)?.focus()
    }
  }, [view])

  const follow = useAimStore((state) => state.follow)
  const stop = useAimStore((state) => state.stop)
  const isFilled = useAimStore((state) => state.before !== null)
  const unfill = useAimStore((state) => state.unfill)
  const isMoving = object.kind === 'aircraft' || object.kind === 'satellite'
  const KindIcon = ICONS[object.kind]

  return (
    <CardFrame
      title={title}
      kind={kind}
      icon={<KindIcon />}
      isTall={view === 'detail'}
      onClose={clear}
      actions={
        <>
          {destination && (
            <Button id={FLY_BUTTON} onClick={() => flyTo(destination)}>
              <FlyIcon className="cramped:hidden" />
              {text.detail.fly(nameInSentence(destination))}
            </Button>
          )}
          {object.kind === 'constellation' && view === 'sky' && (
            <Button onClick={() => (isFilled ? unfill() : fillWith(object))}>
              {isFilled ? (
                <ZoomOutIcon className="cramped:hidden" />
              ) : (
                <ZoomInIcon className="cramped:hidden" />
              )}
              {isFilled ? text.card.zoomOut : text.card.fillScreen}
            </Button>
          )}
          {isMoving && (canFollow || isFollowing) && (
            <Button look="other" aria-pressed={isFollowing} onClick={isFollowing ? stop : follow}>
              {isFollowing ? text.card.following : text.card.follow}
            </Button>
          )}
          <CameraButton object={object} />
          {object.kind !== 'earth' && (
            <SpotButton object={object} isAvailable={canSpot(description)} />
          )}
        </>
      }
    >
      {view === 'detail' && <Facts object={object} most={3} />}
      {view !== 'detail' && isKidMode && <Facts object={object} most={1} />}
      {note && <p className="mb-2">{note}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 tabular-nums">
        {details.map(({ label, value }) => (
          <div key={label} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {object.kind === 'satellite' && view === 'detail' && <ModelNote object={object} />}
      {object.kind === 'aircraft' && view === 'detail' && <AircraftNote id={object.id} />}
      {object.kind === 'satellite' && <NextPass catalogueNumber={object.catalogueNumber} />}
      {view === 'globe' && object.kind === 'satellite' && canFollow && (
        <p className="mt-2 text-xs text-muted">{text.card.trail}</p>
      )}
      {object.kind === 'aircraft' && isLive && details.length > 0 && (
        <p className="mt-2 text-xs text-muted">
          {text.card.notForNavigation}
          {hasRoute && text.card.routeSource}
        </p>
      )}
      <Suspense fallback={<p className="mt-4 text-muted">{text.learn.loading}</p>}>
        <Learn object={object} />
      </Suspense>
    </CardFrame>
  )
}

/** Says so when what shows is only like the satellite. */
function ModelNote({ object }: { object: Extract<SkyObject, { kind: 'satellite' }> }) {
  const satellite = useSatelliteStore((state) => state.satellites.get(object.catalogueNumber))
  if (!satellite || chooseModel(satellite.name, satellite.kind).isExact) return null
  return <p className="mt-2 text-xs text-muted">{text.detail.likeIt}</p>
}

/** Says how much the model is like the plane, and leads to photos of the plane itself. */
function AircraftNote({ id }: { id: string }) {
  // The feed can lose it, and then what was last heard of it still counts.
  const aircraft = findDetailAircraft(id)
  if (!aircraft) return null
  const { registration } = aircraft
  return (
    <div className="mt-2 flex flex-col gap-2 text-xs text-muted">
      <p>{text.detail.planeModel[chooseAircraft(aircraft).match]}</p>
      {registration && /^[A-Z0-9-]+$/i.test(registration) && (
        <p>
          <OutsideLink href={`https://www.jetphotos.com/registration/${registration}`}>
            {text.detail.photos(registration)}
          </OutsideLink>
        </p>
      )}
    </div>
  )
}

/**
 * Looks up the airline and usual route of an aircraft, now that someone has picked it out. Says whether
 * anything was found.
 */
function useUsualRoute(object: SkyObject): boolean {
  const callsign = useAircraftStore(({ tracks }) =>
    object.kind === 'aircraft' ? tracks.get(object.id)?.aircraft.callsign : null,
  )
  const route = useRouteStore(({ routes }) => callsign && routes.get(callsign))
  useEffect(() => {
    if (callsign) void lookUpRoute(callsign)
  }, [callsign])
  return !!route && (route.airline !== null || route.airports.length > 0)
}
