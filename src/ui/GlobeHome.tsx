import { lookFor, placeToGlobe } from '../scene/globe/globe-space.ts'
import { useGlobeStore } from '../store/globe-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { HudButton } from './HudButton.tsx'
import { text } from '../text/text.ts'

/** Turns the globe back to the Observer. */
export function GlobeHome() {
  const place = useObserverStore((state) => state.place)
  const turnTo = useGlobeStore((state) => state.turnTo)
  if (!place) return null
  return (
    <HudButton className="min-h-11" onClick={() => turnTo(lookFor(placeToGlobe(place)))}>
      {text.goToYourPlace}
    </HudButton>
  )
}
