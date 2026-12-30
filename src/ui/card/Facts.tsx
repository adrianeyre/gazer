import type { SkyObject } from '../../scene/sky-object.ts'
import { toDetailObject } from '../../store/detail-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { ISS_CATALOGUE_NUMBER } from '../../data/satellites/satellite.ts'
import { FACTS, type ObjectFact } from '../../text/facts.ts'
import { text } from '../../text/text.ts'

/** What there is to say about a Sky Object, the best first. Most have nothing. */
export function factsOf(object: SkyObject): readonly ObjectFact[] {
  const known = toDetailObject(object)
  if (!known || known.kind === 'earth') return []
  if (known.kind === 'body') return FACTS[known.name]
  if (known.kind === 'aircraft') return []
  return known.catalogueNumber === ISS_CATALOGUE_NUMBER ? FACTS.ISS : []
}

/** The first few facts about a Sky Object, in the words for Kid mode if that is on. */
export function Facts({ object, most }: { object: SkyObject; most: number }) {
  const { units, kidMode } = useSettingsStore()
  const facts = factsOf(object).slice(0, most)
  if (facts.length === 0) return null
  return (
    <section aria-label={text.card.didYouKnow} className="mb-3 rounded-xl bg-ink/10 p-3">
      <h3 className="font-semibold">{text.card.didYouKnow}</h3>
      <ul className="mt-1 flex flex-col gap-1.5">
        {facts.map(({ standard, kid }) => {
          const words = kidMode ? kid : standard
          const said = typeof words === 'string' ? words : words[units]
          return <li key={said}>{said}</li>
        })}
      </ul>
    </section>
  )
}
