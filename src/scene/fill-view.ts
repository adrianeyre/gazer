import { isOverhead } from '../astro/visibility.ts'
import { useAimStore } from '../store/aim-store.ts'
import { locate } from './locate.ts'
import type { SkyObject } from './sky-object.ts'
import { observerNow } from './useObserverFrame.ts'

type Constellation = Extract<SkyObject, { kind: 'constellation' }>

/** Zooms the sky in on a constellation until it fills the screen. Below the horizon, it does nothing. */
export function fillWith(object: Constellation) {
  const { place, time } = observerNow()
  const position = place && locate(object, place, time)
  if (position && isOverhead(position)) useAimStore.getState().fill(object.id)
}
