import { useAircraftStore } from '../store/aircraft-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useLayerStore } from '../store/layer-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { openObject } from './open-object.ts'
import { findNamed } from './labelled-objects.ts'
import { findNear, nearest, type Point } from './pick.ts'
import { starsToScene } from './scene-space.ts'
import { findAircraft } from './sky-aircraft.ts'
import { findBodies } from './sky-bodies.ts'
import { findSkySatellites } from './sky-satellites.ts'
import { observerNow } from './useObserverFrame.ts'

/**
 * Opens the Sky Object nearest to a tap, if any is within reach. `area` holds the view and
 * its labels, and the tap is measured from its top left.
 */
export function pickAt(area: HTMLElement, tap: Point, reach?: number) {
  const { place, time, sun } = observerNow()
  // Without a place, there is nothing in the sky.
  if (!place) return
  const isLive = useClockStore.getState().clock.mode === 'live'
  const { tracks } = useAircraftStore.getState()
  const near = findNear(
    tap,
    {
      look: useLookStore.getState(),
      size: { width: area.clientWidth, height: area.clientHeight },
      layers: useLayerStore.getState(),
      sun,
      starTurn: starsToScene(place, time),
      bodies: findBodies(place, time),
      aircraft: isLive ? findAircraft(tracks, place, time.getTime()) : [],
      satellites: findSkySatellites(place, time, sun),
    },
    reach,
  )
  const object = nearest([...near, ...findNamed(area, tap)])
  if (object) openObject(object)
}
