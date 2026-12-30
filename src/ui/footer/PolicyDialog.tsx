import { HAS_PLANES, HAS_ROUTES } from '../../data/features.ts'
import { makePolicies, type PolicyName, type Point } from '../../text/policies.ts'
import { OutsideLink } from '../about/OutsideLink.tsx'
import { Section } from '../about/AboutDialog.tsx'
import { Dialog } from '../Dialog.tsx'

export const POLICIES = makePolicies({ hasPlanes: HAS_PLANES, hasRoutes: HAS_ROUTES })

/** One of the policies, from `src/text/policies.ts`. */
export function PolicyDialog({ name, onClose }: { name: PolicyName; onClose: () => void }) {
  const { title, updated, sections } = POLICIES[name]
  return (
    <Dialog name="policy" title={title} width="wide" onClose={onClose}>
      <p className="text-sm text-muted">{updated}</p>
      {sections.map((section) => (
        <Section key={section.title} title={section.title}>
          {section.paragraphs?.map((paragraph) => (
            <p key={paragraph} className="max-w-prose">
              {paragraph}
            </p>
          ))}
          {section.points && (
            <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5 marker:text-accent">
              {section.points.map((point) => (
                <li key={point.name ?? point.what}>
                  <Name of={point} />
                  {point.what}
                </li>
              ))}
            </ul>
          )}
          {section.link && (
            <p>
              <OutsideLink href={section.link.url}>{section.link.words}</OutsideLink>
            </p>
          )}
        </Section>
      ))}
    </Dialog>
  )
}

function Name({ of: { name, isCode } }: { of: Point }) {
  if (!name) return null
  if (!isCode) return <strong>{name} </strong>
  return (
    <>
      <code className="rounded bg-ink/10 px-1.5 py-0.5 text-sm wrap-break-word">{name}</code>{' '}
    </>
  )
}
