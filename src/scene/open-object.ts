import { toDetailObject } from '../store/detail-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { flyTo } from './detail/DetailMover.tsx'
import { fillWith } from './fill-view.ts'
import type { SkyObject } from './sky-object.ts'

/**
 * What a tap on a Sky Object does. It opens its card, and flies to whatever can be seen close up: the
 * Sun, the Moon, a planet, a satellite or a plane. A constellation fills the screen.
 */
export function openObject(object: SkyObject) {
  useSelectionStore.getState().select(object)
  const destination = toDetailObject(object)
  if (destination) flyTo(destination)
  else if (object.kind === 'constellation') fillWith(object)
}
