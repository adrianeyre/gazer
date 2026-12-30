import { nameOf } from '../../scene/locate.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { ISS } from '../../store/detail-store.ts'
import { text } from '../../text/text.ts'

/** What to call something in the middle of a sentence, such as "the Moon". */
export function nameInSentence(object: SkyObject): string {
  if (object.kind === 'satellite' && object.catalogueNumber === ISS.catalogueNumber) {
    return text.detail.names.iss
  }
  if (object.kind === 'body' && (object.name === 'Sun' || object.name === 'Moon')) {
    return text.detail.names[object.name]
  }
  const name = nameOf(object)
  return name === text.card.thisSatellite ? text.detail.names.satellite : name
}

/** What to call something at the start of a sentence, such as "The Moon". */
export function nameToStart(object: SkyObject): string {
  const name = nameInSentence(object)
  return name.charAt(0).toLocaleUpperCase(text.locale) + name.slice(1)
}
