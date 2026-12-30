import { findShape } from '../../data/aircraft/aircraft-shape.ts'
import type { Spotted } from '../../data/spotted/spotted-log.ts'
import { nameOf } from '../../scene/locate.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { text } from '../../text/text.ts'

/** Whether something can be spotted now. It need not be Visible, because that is only an estimate. */
export const canSpot = ({ isOverhead }: { isOverhead: boolean }): boolean =>
  isOverhead && useClockStore.getState().clock.mode === 'live'

/** What the Spotted Log keeps about a Sky Object, or null if nobody knows enough about it. */
export function toSpotted(object: SkyObject): Spotted | null {
  switch (object.kind) {
    case 'aircraft': {
      const aircraft = useAircraftStore.getState().tracks.get(object.id)?.aircraft
      if (!aircraft) return null
      return {
        kind: 'aircraft',
        typeCode: aircraft.typeCode,
        callsign: aircraft.callsign ?? aircraft.registration ?? aircraft.id,
        isHelicopter: findShape(aircraft) === 'helicopter',
      }
    }
    case 'satellite':
      return { ...object, name: nameOf(object) }
    case 'star':
      return { kind: 'star', name: nameOf(object) }
    case 'earth':
      return null
    default:
      return object
  }
}

/** What to call something in the log. */
export function nameSpotted(what: Spotted): string {
  switch (what.kind) {
    case 'aircraft':
      return text.log.typeAndCallsign(what.typeCode ?? text.log.unknownType, what.callsign)
    case 'body':
      return text.bodies[what.name]
    case 'constellation':
      return nameOf(what)
    default:
      return what.name
  }
}
