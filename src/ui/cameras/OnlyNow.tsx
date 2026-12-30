import { useClockStore } from '../../store/clock-store.ts'
import { text } from '../../text/text.ts'
import { Button } from '../Button.tsx'

/** In place of a camera while the clock is Scrubbed, with the way back. */
export function OnlyNow({ words }: { words: string }) {
  const returnToLive = useClockStore((state) => state.returnToLive)
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <p>{words}</p>
      <Button look="other" onClick={returnToLive}>
        {text.time.back}
      </Button>
    </div>
  )
}
