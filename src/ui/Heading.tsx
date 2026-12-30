import { nearestCompassPoint } from '../astro/compass.ts'
import { useLookStore } from '../store/look-store.ts'
import { READABLE } from './readable.ts'
import { text } from '../text/text.ts'

/** Which way the view points, from true north. */
export function Heading() {
  const degrees = useLookStore(({ direction }) => Math.round(direction.azimuth) % 360)
  const { short, name } = nearestCompassPoint(degrees)

  return (
    <p
      className={`flex min-h-10 min-w-20 items-center justify-center rounded-xl border border-ink/15 px-3 py-2 text-center font-medium whitespace-nowrap tabular-nums sm:min-w-24 sm:px-4 cramped:min-h-0 cramped:min-w-0 cramped:px-2 cramped:py-1 ${READABLE}`}
    >
      <span className="sr-only">{text.heading(name, degrees)}</span>
      <span aria-hidden>
        {short} {degrees}°
      </span>
    </p>
  )
}
