import { EARLIEST_TIME, LATEST_TIME } from '../../astro/clock.ts'
import { BODIES } from '../../astro/solar-system.ts'
import { CONSTELLATIONS } from '../../data/catalogs/constellations.ts'
import { STARS } from '../../data/catalogs/stars.ts'
import { findLandmark, type LandmarkId } from '../../data/landmarks/landmarks.ts'
import { keyOf, type SkyObject } from '../../scene/sky-object.ts'
import { readCityId } from '../../store/city-store.ts'
import { toDetailObject } from '../../store/detail-store.ts'
import type { View } from '../../store/view-store.ts'
import { text } from '../../text/text.ts'

/**
 * What a link holds. It must never hold where the Observer is, or anything that gives it away. So it
 * leaves out which way the view points and what the globe is turned to: with a time and an object,
 * the first would be enough to work out a place, and the second starts there.
 */
export interface SharedView {
  view: View
  /** Null is Live. */
  time: Date | null
  object: SkyObject | null
  /** What is picked out on the globe, in place of a Sky Object. The link then opens the globe. */
  landmark?: LandmarkId | null
}

/** Goes up if older links would come to mean something else, such as when the star list changes. */
const VERSION = '1'
const VIEWS: readonly View[] = ['sky', 'globe', 'solar', 'detail']

/** Writes a view as the part of a link after the `#`, which browsers do not send to any server. */
export function writeShared({ view, time, object, landmark }: SharedView): string {
  return new URLSearchParams({
    v: VERSION,
    // A Landmark is only on the globe, and its card can stay open in another view.
    view: landmark ? 'globe' : view,
    time: time ? String(Math.round(time.getTime() / 1000)) : 'live',
    ...(landmark ? { landmark } : object && { object: keyOf(object) }),
  })
    .toString()
    .replaceAll('%3A', ':')
}

/** Reads the part of a link after the `#`, or gives null if it is damaged or too old to follow. */
export function readShared(hash: string): SharedView | null {
  const values = new URLSearchParams(hash.replace(/^#/, ''))
  const view = VIEWS.find((one) => one === values.get('view'))
  const time = readTime(values.get('time'))
  const key = values.get('object')
  const object = key === null ? null : readObject(key)
  if (values.get('v') !== VERSION || !view || time === undefined) return null
  if (key !== null && !object) return null
  // There has to be something to fly to.
  if (view === 'detail' && !(object && toDetailObject(object))) return null
  const landmark = values.get('landmark')
  if (landmark === null) return { view, time, object }
  if (view !== 'globe' || object || !mayBeLandmark(landmark)) return null
  return { view, time, object, landmark }
}

/** Whether a Landmark is in the data. For a City, only its list can tell, once it is here. */
const mayBeLandmark = (id: string) => findLandmark(id) !== null || readCityId(id) !== null

/** Whether what comes after the `#` is meant to be a shared view at all. */
export const isShared = (hash: string) => /^#(.*&)?v=/.test(hash)

function readTime(value: string | null): Date | null | undefined {
  if (value === 'live') return null
  if (!value || !/^-?\d+$/.test(value)) return undefined
  const time = Number(value) * 1000
  return time >= EARLIEST_TIME && time <= LATEST_TIME ? new Date(time) : undefined
}

/** The opposite of `keyOf`. */
function readObject(key: string): SkyObject | null {
  if (key === 'earth') return { kind: 'earth' }
  const [kind, id = ''] = key.split(':')
  switch (kind) {
    case 'aircraft':
      // Nobody knows what it is called until it is heard from.
      return /^~?[0-9a-f]{6}$/i.test(id) ? { kind, id, name: text.share.thisPlane } : null
    case 'satellite':
      return /^\d{1,9}$/.test(id) ? { kind, catalogueNumber: Number(id) } : null
    case 'body': {
      const name = BODIES.find((body) => body === id)
      return name ? { kind, name } : null
    }
    case 'star':
      return /^\d{1,6}$/.test(id) && Number(id) < STARS.length ? { kind, star: Number(id) } : null
    case 'constellation':
      return CONSTELLATIONS.some((one) => one.id === id) ? { kind, id } : null
    default:
      return null
  }
}
