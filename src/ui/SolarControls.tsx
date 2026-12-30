import { SOLAR_BODIES, type SolarBody } from '../astro/orbits.ts'
import { toSolarObject } from '../scene/solar/solar-model.ts'
import { goToSolar } from '../scene/solar/SolarMover.tsx'
import { useSelectionStore } from '../store/selection-store.ts'
import { useSolarStore, type SolarScale } from '../store/solar-store.ts'
import { HudDisclosure } from './HudDisclosure.tsx'
import { GoToIcon } from './icons.tsx'
import { READABLE, WINDOW } from './readable.ts'
import { Segments } from './Segments.tsx'
import { text } from '../text/text.ts'

const SCALES: readonly (readonly [scale: SolarScale, name: string])[] = [
  ['readable', text.solar.readable],
  ['true', text.solar.toScale],
]

/** Changes the scale of the Solar System View, and goes to a planet however small it is. */
export function SolarControls() {
  const scale = useSolarStore((state) => state.scale)
  const chooseScale = useSolarStore((state) => state.chooseScale)

  return (
    <div className="flex max-w-full flex-col items-center gap-2 sm:items-start xl:items-center">
      <output
        className={`max-w-sm rounded-xl border border-ink/15 px-3 py-1.5 text-sm ${READABLE}`}
      >
        {text.solar.notes[scale]}
      </output>
      <div className="flex items-center gap-2">
        <Segments label={text.solar.scale} options={SCALES} chosen={scale} onChoose={chooseScale} />
        <HudDisclosure
          label={
            <>
              <GoToIcon />
              {text.solar.goTo}
            </>
          }
        >
          {(id, close) => <Places id={id} close={close} />}
        </HudDisclosure>
      </div>
    </div>
  )
}

function Places({ id, close }: { id: string; close: () => void }) {
  const select = useSelectionStore((state) => state.select)

  function choose(to: SolarBody | 'everything') {
    // First, so that the focus goes back to the button, and from there to the card.
    close()
    goToSolar(to)
    if (to !== 'everything') select(toSolarObject(to))
  }

  return (
    <ul
      id={id}
      className={`pointer-events-auto absolute right-0 bottom-full mb-3 max-h-[62dvh] w-48 overflow-y-auto rounded-2xl p-2 sm:right-auto sm:left-0 ${WINDOW}`}
    >
      {(['everything', ...SOLAR_BODIES] as const).map((to) => (
        <li key={to}>
          <button
            type="button"
            onClick={() => choose(to)}
            className="min-h-10 w-full cursor-pointer rounded-lg px-3 text-left hover:bg-ink/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink"
          >
            {to === 'everything' ? text.solar.everything : text.bodies[to]}
          </button>
        </li>
      ))}
    </ul>
  )
}
