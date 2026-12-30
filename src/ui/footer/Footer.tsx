import { useState, type ReactNode } from 'react'
import { version } from '../../../package.json'
import { REPOSITORY_URL, type PolicyName } from '../../text/policies.ts'
import { text } from '../../text/text.ts'
import { GitHubIcon } from '../icons.tsx'
import { ChangelogDialog } from './ChangelogDialog.tsx'
import { POLICIES, PolicyDialog } from './PolicyDialog.tsx'

const ORDER: readonly PolicyName[] = ['privacy', 'terms', 'cookies', 'accessibility']

const LINK =
  'inline-flex min-h-6 cursor-pointer items-center gap-1.5 rounded whitespace-nowrap underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink'

/** The bottom of every view: who made the site, its version, and its policies. It always shows. */
export function Footer() {
  const [open, setOpen] = useState<PolicyName | 'changelog' | null>(null)
  const close = () => setOpen(null)

  return (
    <footer className="relative z-20 shrink-0 border-t border-ink/15 bg-surface pr-[max(0.75rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] pl-[max(0.75rem,env(safe-area-inset-left))] text-xs text-muted sm:text-[0.8125rem]">
      <nav aria-label={text.footer.label}>
        {/* With very large text, it is one row that scrolls sideways, to leave room for the sky. */}
        <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5 py-1.5 sm:gap-x-6 cramped:flex-nowrap cramped:justify-start cramped:overflow-x-auto">
          <li>
            <a href={REPOSITORY_URL} target="_blank" rel="noreferrer" className={LINK}>
              <GitHubIcon />
              {text.footer.design}
              <span className="sr-only">{text.footer.designNote}</span>
            </a>
          </li>
          <Item onPress={() => setOpen('changelog')}>
            {text.footer.version(version)}
            <span className="sr-only">{text.footer.versionNote}</span>
          </Item>
          {ORDER.map((name) => (
            <Item key={name} onPress={() => setOpen(name)}>
              {POLICIES[name].title}
            </Item>
          ))}
        </ul>
      </nav>
      {open === 'changelog' && <ChangelogDialog onClose={close} />}
      {open && open !== 'changelog' && <PolicyDialog name={open} onClose={close} />}
    </footer>
  )
}

const Item = ({ onPress, children }: { onPress: () => void; children: ReactNode }) => (
  <li>
    <button type="button" aria-haspopup="dialog" onClick={onPress} className={LINK}>
      {children}
    </button>
  </li>
)
