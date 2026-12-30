import { isOverhead } from '../../astro/visibility.ts'
import { fillWith } from '../../scene/fill-view.ts'
import { isOnGlobe, locateOnGlobe } from '../../scene/globe/globe-objects.ts'
import { lookOver } from '../../scene/globe/GlobeMover.tsx'
import { locate } from '../../scene/locate.ts'
import { solarBodyOf } from '../../scene/solar/solar-model.ts'
import { goToSolar } from '../../scene/solar/SolarMover.tsx'
import { useAimStore } from '../../store/aim-store.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { currentTime } from '../../store/clock-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import type { SkyObject } from '../../scene/sky-object.ts'

/** Opens the card of a Sky Object, and turns the view to it if it is there to be seen. */
export function showObject(object: SkyObject) {
  const { view, choose, goBack } = useViewStore.getState()
  if (view === 'detail') {
    // There is only one thing to see there.
    goBack()
    showObject(object)
    return
  }
  const body = solarBodyOf(object)
  if (body && (view === 'solar' || body === 'Earth')) {
    choose('solar')
    useSelectionStore.getState().select(object)
    goToSolar(body)
    return
  }
  useLayerStore.getState().reveal(object)
  useSelectionStore.getState().select(object)
  const { place } = useObserverStore.getState()
  if (view === 'globe' && isOnGlobe(object)) {
    const at = place && locateOnGlobe(object, place, currentTime())
    if (at) useGlobeStore.getState().turnTo(lookOver(at, { altitude: 0 }))
    return
  }
  // The stars are only in the Sky View, and the planets are not on the globe.
  choose('sky')
  if (object.kind === 'constellation') {
    fillWith(object)
    return
  }
  const position = place && locate(object, place, currentTime())
  if (position && isOverhead(position)) useAimStore.getState().turnTo(position)
}
