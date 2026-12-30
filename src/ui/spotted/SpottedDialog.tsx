import { useRef, useState } from 'react'
import { findProgress, offeredBadges } from '../../data/spotted/badges.ts'
import { HAS_PLANES } from '../../data/features.ts'
import { keyOfSpotted } from '../../data/spotted/spotted-log.ts'
import { useSpottedStore } from '../../store/spotted-store.ts'
import { text } from '../../text/text.ts'
import { Dialog } from '../Dialog.tsx'
import { formatDate, formatMoment } from '../format-time.ts'
import { useNow } from '../useNow.ts'
import { HudButton } from '../HudButton.tsx'
import { BadgeArt } from './BadgeArt.tsx'
import { nameSpotted } from './to-spotted.ts'

/** The Badges, and everything in the Spotted Log. */
export function SpottedDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog name="log" title={text.log.title} width="wide" onClose={onClose}>
      <p className="text-sm text-muted">{text.log.stays}</p>
      <Entries />
      <Badges />
    </Dialog>
  )
}

function Entries() {
  const { entries, remove } = useSpottedStore()
  const heading = useRef<HTMLHeadingElement>(null)
  const [message, setMessage] = useState('')
  const now = new Date(useNow())

  return (
    <section className="flex flex-col gap-2">
      <h3 ref={heading} tabIndex={-1} className="text-lg font-semibold focus:outline-none">
        {text.log.spotted}
      </h3>
      <output className={message ? 'text-sm' : 'sr-only'}>{message}</output>
      {entries.length === 0 && <p>{text.log.empty}</p>}
      {entries.length > 0 && (
        <ul className="flex flex-col divide-y divide-ink/20 border-y border-ink/20">
          {entries.map(({ what, count, lastAt }) => {
            const key = keyOfSpotted(what)
            const name = nameSpotted(what)
            const when = formatMoment(new Date(lastAt), now)
            return (
              <li key={key} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="font-semibold wrap-break-word">{name}</p>
                  <p className="text-sm text-muted">
                    {count === 1 ? text.log.once(when) : text.log.times(count, when)}
                  </p>
                </div>
                <HudButton
                  className="min-h-11 shrink-0 text-sm"
                  onClick={() => {
                    const isRemoved = remove(key)
                    setMessage(isRemoved ? text.log.removed(name) : text.log.removeFailed)
                    // The button that was pressed has gone.
                    if (isRemoved) heading.current?.focus()
                  }}
                >
                  {text.log.remove} <span className="sr-only">{name}</span>
                </HudButton>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function Badges() {
  const { entries, badges } = useSpottedStore()
  const offered = offeredBadges(HAS_PLANES, badges)
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-lg font-semibold">
        {text.badges.title}{' '}
        <span className="ml-2 font-sans text-sm font-normal text-muted">
          {text.badges.count(Object.keys(badges).length, offered.length)}
        </span>
      </h3>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-x-4 gap-y-6 cramped:grid-cols-1">
        {offered.map((id) => {
          const { name, how } = text.badges.each[id]
          const earnedAt = badges[id]
          const { done, target } = findProgress(id, entries)
          return (
            <li key={id} className="flex flex-col items-center gap-2 text-center">
              <BadgeArt id={id} isEarned={earnedAt !== undefined} className="w-full max-w-40" />
              <div className="min-w-0 text-sm">
                <p className="text-base font-semibold wrap-break-word">{name}</p>
                <p>{how}</p>
                <p className="text-muted tabular-nums">
                  {earnedAt === undefined
                    ? text.badges.progress(done, target)
                    : text.badges.earned(formatDate(new Date(earnedAt)))}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
