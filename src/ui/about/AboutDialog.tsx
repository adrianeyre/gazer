import type { ReactNode } from 'react'
import { HAS_PLANES } from '../../data/features.ts'
import { text } from '../../text/text.ts'
import { Dialog } from '../Dialog.tsx'
import { OutsideLink } from './OutsideLink.tsx'

const words = text.about
const CODE_URL = 'https://github.com/adrianeyre/gazer'

/** What Gazer is, and what not to use it for. */
export function AboutDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog name="about" title={words.title} onClose={onClose}>
      <p>{words.what(HAS_PLANES)}</p>
      <Section title={words.warningTitle}>
        <p>{words.warning}</p>
      </Section>
      <Section title={words.estimatesTitle}>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {HAS_PLANES && <li>{words.planeEstimate}</li>}
          {words.estimates.map((estimate) => (
            <li key={estimate}>{estimate}</li>
          ))}
        </ul>
      </Section>
      <Section title={words.codeTitle}>
        <p>
          {words.code} <OutsideLink href={CODE_URL}>{CODE_URL.replace('https://', '')}</OutsideLink>
        </p>
      </Section>
    </Dialog>
  )
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-lg font-semibold">{title}</h3>
      {children}
    </section>
  )
}
