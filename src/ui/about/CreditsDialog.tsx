import { useMemo } from 'react'
import FONT_NOTICE from '@fontsource/b612/LICENSE?raw'
import ATTRIBUTION from '../../../docs/ATTRIBUTION.md?raw'
import CONSTELLATION_NOTICE from '../../data/catalogs/d3-celestial-licence.txt?raw'
import FLAG_NOTICE from '../../data/landmarks/flag-icons-licence.txt?raw'
import { text } from '../../text/text.ts'
import { Dialog } from '../Dialog.tsx'
import { Section } from './AboutDialog.tsx'
import { OutsideLink } from './OutsideLink.tsx'
import { readAttribution, type Part } from './read-attribution.ts'

const words = text.credits

/** Everyone whose work Gazer uses, from `docs/ATTRIBUTION.md`. */
export default function CreditsDialog({ onClose }: { onClose: () => void }) {
  const sections = useMemo(() => readAttribution(ATTRIBUTION), [])
  return (
    <Dialog name="credits" title={words.title} onClose={onClose}>
      <p>{words.intro}</p>
      {sections.map(({ title, entries }) => (
        <Section key={title} title={title}>
          <ul className="flex flex-col divide-y divide-ink/20 border-y border-ink/20">
            {entries.map(({ name, source, author, licence, credit, changed }) => (
              <li key={toText(name)} className="flex flex-col gap-1 py-3">
                <h4 className="font-semibold">
                  <Parts of={name} />
                </h4>
                <dl className="flex flex-col gap-1 text-sm">
                  <Line label={words.author} parts={author} />
                  <Line label={words.source} parts={source} />
                  <Line label={words.licence} parts={licence} />
                  <Line label={words.credit} parts={credit} />
                  {changed && <Line label={words.changed} parts={changed} />}
                </dl>
              </li>
            ))}
          </ul>
        </Section>
      ))}
      <Section title={words.codeTitle}>
        <p>
          {words.code} <OutsideLink href="/licences.txt">{words.codeLink}</OutsideLink>
        </p>
        <h4 className="font-semibold">{words.constellationNotice}</h4>
        <p className="text-sm whitespace-pre-line text-muted">{CONSTELLATION_NOTICE}</p>
        <h4 className="font-semibold">{words.fontNotice}</h4>
        <p className="text-sm whitespace-pre-line text-muted">{FONT_NOTICE}</p>
        <h4 className="font-semibold">{words.flagNotice}</h4>
        <p className="text-sm whitespace-pre-line text-muted">{FLAG_NOTICE}</p>
      </Section>
    </Dialog>
  )
}

const toText = (parts: readonly Part[]) => parts.map((part) => part.text).join('')

const Line = ({ label, parts }: { label: string; parts: readonly Part[] }) => (
  <div>
    <dt className="inline text-muted">{label}: </dt>
    <dd className="inline wrap-break-word">
      <Parts of={parts} />
    </dd>
  </div>
)

const Parts = ({ of: parts }: { of: readonly Part[] }) =>
  parts.map(({ text: said, url }, index) =>
    url ? (
      // The same words can come twice, and the parts never change places.
      // oxlint-disable-next-line react/no-array-index-key
      <OutsideLink key={index} href={url}>
        {said}
      </OutsideLink>
    ) : (
      said
    ),
  )
