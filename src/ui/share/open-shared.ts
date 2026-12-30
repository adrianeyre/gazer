import type { Place } from '../../astro/place.ts'
import { isOverhead } from '../../astro/visibility.ts'
import { HAS_PLANES } from '../../data/features.ts'
import { isUsableAt } from '../../data/satellites/data-age.ts'
import type { LandmarkId } from '../../data/landmarks/landmarks.ts'
import { flyTo } from '../../scene/detail/DetailMover.tsx'
import { locateOnGlobe } from '../../scene/globe/globe-objects.ts'
import { locate } from '../../scene/locate.ts'
import { nameAircraft } from '../../scene/sky-aircraft.ts'
import { keyOf, type SkyObject } from '../../scene/sky-object.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { findCity, readCityId, useCityStore } from '../../store/city-store.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { toDetailObject } from '../../store/detail-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useShareStore } from '../../store/share-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { text } from '../../text/text.ts'
import { nameInSentence, nameToStart } from '../card/name-in-sentence.ts'
import { showLandmark } from '../search/show-landmark.ts'
import { showObject } from '../search/show-object.ts'
import { isShared, readShared, type SharedView } from './share-link.ts'

/** What is needed to find a shared object is still on its way. */
const WAITING = Symbol('waiting')

/** Opens the view in the page's own link, now and whenever that changes. */
export function followSharedLinks(): () => void {
  let stopWaiting: (() => void) | null = null
  function open() {
    const { hash, pathname, search } = window.location
    if (!isShared(hash)) return
    stopWaiting?.()
    // Once followed, it would only get out of date. A reload then starts as usual.
    window.history.replaceState(window.history.state, '', pathname + search)
    const shared = readShared(hash)
    if (shared) stopWaiting = openShared(shared)
    else useShareStore.getState().say(text.share.damaged)
  }
  open()
  window.addEventListener('hashchange', open)
  return () => {
    stopWaiting?.()
    window.removeEventListener('hashchange', open)
  }
}

/**
 * Opens a shared view. Its object may have to wait until there is a place to see it from, or until it
 * has been downloaded. Calling what this gives back stops waiting.
 */
export function openShared({ view, time, object, landmark }: SharedView): () => void {
  const { returnToLive, jump, run } = useClockStore.getState()
  if (time) {
    run(1)
    jump(time)
  } else returnToLive()
  useSelectionStore.getState().clear()
  useLandmarkStore.getState().clear()
  useShareStore.getState().say(null)
  useViewStore.getState().choose(view === 'detail' ? 'sky' : view)
  if (landmark) return openLandmark(landmark)
  if (!object) return () => {}

  // A plane has to be heard from first.
  const destination =
    view === 'detail' && object.kind !== 'aircraft' ? toDetailObject(object) : null
  if (destination) flyTo(destination)
  if (object.kind !== 'aircraft') {
    useLayerStore.getState().reveal(object)
    useSelectionStore.getState().select(object)
  }

  const stops: (() => void)[] = []
  let isDone = false
  function stop() {
    isDone = true
    stops.forEach((unsubscribe) => unsubscribe())
  }
  function check() {
    if (isDone || !object) return
    const outcome = arrive(object, view === 'detail')
    if (outcome === WAITING) return
    stop()
    useShareStore.getState().say(outcome)
  }
  check()
  if (!isDone) {
    const { place } = useObserverStore.getState()
    if (!place && object.kind !== 'earth') {
      useShareStore.getState().say(text.share.needsPlace(nameInSentence(object)))
    }
    stops.push(
      ...[useObserverStore, useSatelliteStore, useAircraftStore, useClockStore].map((store) =>
        store.subscribe(check),
      ),
      // Whoever has picked something else, or closed the card, no longer wants this.
      useSelectionStore.subscribe(({ selected }) => {
        if (object.kind === 'aircraft' ? selected : selected && keyOf(selected) !== keyOf(object)) {
          stop()
        }
      }),
    )
  }
  return stop
}

/** Opens a Landmark's card on the globe. A City may have to wait for the list. */
function openLandmark(landmark: LandmarkId): () => void {
  const { say } = useShareStore.getState()
  if (readCityId(landmark) === null) {
    showLandmark(landmark)
    return () => {}
  }
  const stops: (() => void)[] = []
  let isDone = false
  function stop() {
    isDone = true
    stops.forEach((unsubscribe) => unsubscribe())
  }
  function check() {
    if (isDone) return
    const { list, hasFailed } = useCityStore.getState()
    if (!list && !hasFailed) return
    stop()
    if (findCity(landmark)) {
      say(null)
      showLandmark(landmark)
      return
    }
    say(list ? text.share.landmarkGone : text.share.citiesFailed)
    // The usual view.
    useClockStore.getState().returnToLive()
    useViewStore.getState().choose('sky')
  }
  useCityStore.getState().load()
  check()
  if (!isDone) {
    say(text.share.landmarkLoading)
    // Whoever has picked something else, or left the globe, no longer wants this.
    const giveUp = () => {
      say(null)
      stop()
    }
    stops.push(
      useCityStore.subscribe(check),
      useSelectionStore.subscribe(({ selected }) => selected && giveUp()),
      useLandmarkStore.subscribe(({ picked }) => picked !== null && giveUp()),
      useViewStore.subscribe(({ view }) => view !== 'globe' && giveUp()),
    )
  }
  return stop
}

/** Turns to a shared object if it can be found. Gives back what to say about it, if anything. */
function arrive(object: SkyObject, isCloseUp: boolean): string | null | typeof WAITING {
  if (object.kind === 'earth') return null
  if (object.kind === 'aircraft' && !HAS_PLANES) return text.share.noPlanes
  const { place } = useObserverStore.getState()
  if (!place) return WAITING
  if (object.kind === 'aircraft') return arriveAtAircraft(object, place, isCloseUp)
  if (object.kind === 'satellite') {
    const { satellites, isUnavailable } = useSatelliteStore.getState()
    const satellite = satellites.get(object.catalogueNumber)
    if (!satellite) {
      if (satellites.size === 0 && !isUnavailable) return WAITING
      useSelectionStore.getState().clear()
      return text.share.satelliteGone
    }
    if (!isUsableAt(satellite.fetchedAt, currentTime().getTime())) return text.share.satelliteTooOld
  }
  const position = locate(object, place, currentTime())
  // The worker may still be finding where the satellites are.
  if (!position) return WAITING
  turnTo(object, place)
  return isOverhead(position) ? null : text.share.notOverhead(nameToStart(object))
}

function arriveAtAircraft(
  object: Extract<SkyObject, { kind: 'aircraft' }>,
  place: Place,
  isCloseUp: boolean,
): string | null | typeof WAITING {
  if (useClockStore.getState().clock.mode !== 'live') return text.share.planeGone(object.name)
  const { tracks, answeredAt, problem } = useAircraftStore.getState()
  const track = tracks.get(object.id)
  if (!track) {
    return answeredAt === null && !problem ? WAITING : text.share.planeGone(object.name)
  }
  const found = { ...object, name: nameAircraft(track.aircraft) }
  useLayerStore.getState().reveal(found)
  useSelectionStore.getState().select(found)
  if (isCloseUp) {
    flyTo(found)
    return null
  }
  turnTo(found, place)
  const position = locate(found, place, currentTime())
  return position && isOverhead(position) ? null : text.share.notOverhead(found.name)
}

/** Turns the open view to an object, unless that would mean changing the view. */
function turnTo(object: SkyObject, place: Place) {
  const { view } = useViewStore.getState()
  const isHere =
    view === 'sky' ||
    (view === 'globe' && !!locateOnGlobe(object, place, currentTime())) ||
    (view === 'solar' && (object.kind === 'body' || object.kind === 'earth'))
  if (isHere) showObject(object)
}
