import type { BodyName } from '../astro/solar-system.ts'

/** Says which Sky Object is meant, by an identity that does not change while it moves. */
export type SkyObject =
  | {
      kind: 'aircraft'
      /** Its 24-bit address. */
      id: string
      /** What it is called, as the live feed may stop telling us about it. */
      name: string
    }
  | { kind: 'satellite'; catalogueNumber: number }
  | { kind: 'body'; name: BodyName }
  /** Only the Solar System View shows it. */
  | { kind: 'earth' }
  | {
      kind: 'star'
      /** Its place in `STARS`. */
      star: number
    }
  | {
      kind: 'constellation'
      /** The International Astronomical Union's three letters. */
      id: string
    }

/** A text that is the same only for the same Sky Object. */
export function keyOf(object: SkyObject): string {
  switch (object.kind) {
    case 'aircraft':
    case 'constellation':
      return `${object.kind}:${object.id}`
    case 'satellite':
      return `satellite:${object.catalogueNumber}`
    case 'body':
      return `body:${object.name}`
    case 'earth':
      return 'earth'
    default:
      return `star:${object.star}`
  }
}
