import { useState } from 'react'
import type { BadgeId } from '../../data/spotted/badges.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { useSpottedStore } from '../../store/spotted-store.ts'
import { text } from '../../text/text.ts'
import { nameToStart } from '../card/name-in-sentence.ts'
import { Button } from '../Button.tsx'
import { CheckIcon } from '../icons.tsx'
import { BadgeArt } from './BadgeArt.tsx'
import { nameSpotted, toSpotted } from './to-spotted.ts'

type Outcome = { message: string; earned: readonly BadgeId[] } | 'failed'

/** Puts a Sky Object in the Spotted Log, and says so, with any Badge that this earns. */
export function SpotButton({ object, isAvailable }: { object: SkyObject; isAvailable: boolean }) {
  const spot = useSpottedStore((state) => state.spot)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const isDone = outcome !== null && outcome !== 'failed'

  function press() {
    const what = toSpotted(object)
    if (isDone || !what) return
    const result = spot(what)
    if (!result) {
      setOutcome('failed')
      return
    }
    const { entry, earned } = result
    const name = what.kind === 'aircraft' ? nameSpotted(what) : nameToStart(object)
    const message =
      entry.count === 1 ? text.spotting.spotted(name) : text.spotting.again(name, entry.count)
    setOutcome({ message, earned })
  }

  return (
    <>
      {(isAvailable || outcome) && (
        <Button
          look="other"
          // Unlike `disabled`, this keeps the focus on the button that was just pressed. Opening the
          // card again allows another spotting.
          aria-disabled={isDone}
          onClick={press}
        >
          {isDone && <CheckIcon />}
          {text.spotting.button}
        </Button>
      )}
      {/* It is here even when empty, because a screen reader reads out only what changes inside it. */}
      <output className={outcome ? 'basis-full text-sm' : 'sr-only'}>
        {outcome === 'failed' && <p className="text-problem">{text.spotting.failed}</p>}
        {isDone && <p>{outcome.message}</p>}
        {isDone &&
          outcome.earned.map((id) => (
            <p key={id} className="celebrate mt-2 flex items-center gap-3 font-semibold">
              <BadgeArt id={id} isEarned className="size-20" />
              {text.spotting.earned(text.badges.each[id].name)}
            </p>
          ))}
      </output>
    </>
  )
}
