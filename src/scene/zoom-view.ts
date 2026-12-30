import { currentTime } from '../store/clock-store.ts'
import { FURTHEST, useDetailStore } from '../store/detail-store.ts'
import {
  HIGHEST_ALTITUDE,
  LOWEST_ALTITUDE,
  START_ALTITUDE,
  useGlobeStore,
} from '../store/globe-store.ts'
import { useAimStore } from '../store/aim-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { usePhoneStore } from '../store/phone-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { FURTHEST_DISTANCE, NEAREST, useSolarStore } from '../store/solar-store.ts'
import { useViewStore } from '../store/view-store.ts'
import { lookFor, placeToGlobe } from './globe/globe-space.ts'
import { START_FIELD_OF_VIEW, WIDEST_FIELD_OF_VIEW } from './look-direction.ts'
import { openObject } from './open-object.ts'
import { findModel, modelRadius, solarBodyOf, toSolarObject } from './solar/solar-model.ts'
import { goToSolar } from './solar/SolarMover.tsx'

/*
 * Zooming goes on from one view to the next, as if all of them were one place. Out: from the sky to
 * the globe, to the planets. In: the other way. Out from a close-up goes back to where it belongs.
 */

/** How many times further someone must zoom, past where a view ends, to go on to the next. */
const PUSH_THROUGH = 1.6
/** A pause this long starts the push again, in milliseconds. */
const PUSH_WITHIN = 700
/** A trackpad goes on scrolling after the fingers leave it. That must not go through two views. */
const REST_MS = 900
/** One long scroll only ever leaves one view. The next needs a new scroll, after a gap this long. */
const NEW_SCROLL_MS = 250

let pushed = 0
let pushedAt = 0
let restUntil = 0
let lastZoomAt = 0
let hasLeft = false

/** Whether zooming past the end of a view has gone far enough to leave it. */
function pushThrough(times: number, isPress: boolean): boolean {
  const now = Date.now()
  const by = Math.log(times)
  const isFresh = now - pushedAt > PUSH_WITHIN || Math.sign(by) !== Math.sign(pushed)
  pushed = isFresh ? by : pushed + by
  pushedAt = now
  if (!isPress && (hasLeft || Math.abs(pushed) < Math.log(PUSH_THROUGH))) return false
  hasLeft = !isPress
  pushed = 0
  restUntil = now + REST_MS
  // While one view fades into the next, scrolling reaches neither. That is not a gap.
  lastZoomAt = restUntil
  return true
}

/** A limit is only ever reached within a rounding error. */
const NEARLY = 1.0001

/**
 * Makes the open view this many times larger, or smaller if it is less than 1. `isPress` is for a
 * button, which leaves a view as soon as there is no further to zoom in it.
 */
export function zoomView(times: number, isPress = false) {
  if (times === 1) return
  const now = Date.now()
  if (now - lastZoomAt > NEW_SCROLL_MS) hasLeft = false
  lastZoomAt = now
  if (!isPress && now < restUntil) return
  const isOut = times < 1
  const { view } = useViewStore.getState()
  if (view === 'sky') {
    const { fieldOfView, zoomBy } = useLookStore.getState()
    if (isOut && fieldOfView * NEARLY >= WIDEST_FIELD_OF_VIEW) {
      if (pushThrough(times, isPress)) skyToGlobe()
      return
    }
    const { aim, stop, keepView } = useAimStore.getState()
    if (aim && aim.kind !== 'follow') stop()
    keepView()
    zoomBy(times)
  } else if (view === 'globe') {
    const { look, zoomBy } = useGlobeStore.getState()
    if (isOut && look.altitude * NEARLY >= HIGHEST_ALTITUDE) {
      if (pushThrough(times, isPress)) globeToPlanets()
    } else if (!isOut && look.altitude <= LOWEST_ALTITUDE * NEARLY) {
      if (pushThrough(times, isPress)) globeToSky()
    } else zoomBy(times)
  } else if (view === 'solar') {
    const { look, focus, amount, flight, zoomBy } = useSolarStore.getState()
    if (!flight && !isOut && look.distance <= NEAREST * modelRadius(focus, amount) * NEARLY) {
      if (pushThrough(times, isPress)) planetsToFocus()
    } else zoomBy(times)
  } else {
    const { look, home, flight, zoomBy } = useDetailStore.getState()
    if (!flight && isOut && look.distance * NEARLY >= home * FURTHEST) {
      if (pushThrough(times, isPress)) leaveDetail()
    } else zoomBy(times)
  }
}

/** Whether the view can still go in, or out. Only the planets have an end, and that is outwards. */
export const canZoomOut = (view: string, distance: number) =>
  view !== 'solar' || distance * NEARLY < FURTHEST_DISTANCE

/** Rises from the Observer's place until the whole Earth shows. */
function skyToGlobe() {
  const { place } = useObserverStore.getState()
  useViewStore.getState().choose('globe')
  if (!place) return
  const over = lookFor(placeToGlobe(place))
  useGlobeStore.getState().lookAt({ ...over, altitude: LOWEST_ALTITUDE * 2 })
  useGlobeStore.getState().turnTo({ ...over, altitude: START_ALTITUDE })
}

/** Comes down to the Observer's place, and looks round from there. */
function globeToSky() {
  if (!useObserverStore.getState().place) return
  if (usePhoneStore.getState().status !== 'off') return
  const { widenTo, direction } = useLookStore.getState()
  useViewStore.getState().choose('sky')
  widenTo(WIDEST_FIELD_OF_VIEW)
  useAimStore.getState().glideTo({ ...direction, fieldOfView: START_FIELD_OF_VIEW })
}

function globeToPlanets() {
  useSelectionStore.getState().clear()
  useViewStore.getState().choose('solar')
  const { look, amount, startAt } = useSolarStore.getState()
  startAt('Earth', { ...look, distance: modelRadius('Earth', amount) * 40 })
  goToSolar('everything')
}

/** Goes on from the planets to a close look at the one in the middle. */
function planetsToFocus() {
  const { focus } = useSolarStore.getState()
  if (focus !== 'Earth') {
    openObject(toSolarObject(focus))
    return
  }
  useViewStore.getState().choose('globe')
  const { place } = useObserverStore.getState()
  const { look, lookAt } = useGlobeStore.getState()
  const over = place ? lookFor(placeToGlobe(place)) : look
  lookAt({ ...over, altitude: START_ALTITUDE * 2 })
}

/**
 * Leaves a close-up. From the Sun, the Moon or a planet, it backs away until every orbit shows, and
 * starts from the same side and the same size, so that nothing jumps. A satellite or a plane goes
 * back to where it was picked out.
 */
export function leaveDetail() {
  const { object, look } = useDetailStore.getState()
  const body = solarBodyOf(object)
  if (!body) {
    useViewStore.getState().goBack()
    return
  }
  useSelectionStore.getState().clear()
  useViewStore.getState().choose('solar')
  const { amount, startAt } = useSolarStore.getState()
  const radius = findModel(currentTime(), amount)[body].radius
  startAt(body, { ...look, distance: look.distance * radius })
  goToSolar('everything')
}
