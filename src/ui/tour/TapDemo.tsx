import { useState } from 'react'
import { prefersReducedMotion } from '../../store/settings-store.ts'
import { text } from '../../text/text.ts'
import { Button } from '../Button.tsx'

/** Dots of the sky behind it, as how far across and down they are. */
const STARS = [
  [24, 30],
  [58, 132],
  [96, 18],
  [142, 154],
  [186, 26],
  [214, 118],
  [238, 58],
  [262, 160],
  [290, 22],
  [318, 96],
  [344, 148],
  [372, 44],
  [388, 118],
] as const

/** Orion, around its belt. */
const ORION = {
  betelgeuse: [-22, -44],
  bellatrix: [20, -40],
  alnitak: [-9, 3],
  alnilam: [0, 0],
  mintaka: [9, -4],
  saiph: [-18, 46],
  rigel: [25, 42],
} as const
const LINES: readonly (readonly [keyof typeof ORION, keyof typeof ORION])[] = [
  ['betelgeuse', 'bellatrix'],
  ['betelgeuse', 'alnitak'],
  ['bellatrix', 'mintaka'],
  ['alnitak', 'alnilam'],
  ['alnilam', 'mintaka'],
  ['alnitak', 'saiph'],
  ['mintaka', 'rigel'],
  ['saiph', 'rigel'],
]

/**
 * Shows what the step says: a tap on a constellation fills the screen with it, and its card can be
 * dragged out of the way. It plays once, in under five seconds, and then waits to be asked. With
 * reduced motion, it is only its last picture. The words beside it say the same, so it is hidden from
 * screen readers.
 */
export function TapDemo() {
  const [plays, setPlays] = useState(0)
  return (
    <div className="flex flex-col items-start gap-2 cramped:hidden">
      <svg
        key={plays}
        aria-hidden
        viewBox="0 0 400 180"
        className="tap-demo w-full rounded-xl bg-night"
      >
        {STARS.map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="1" className="fill-white/50" />
        ))}
        <g className="tap-demo-orion">
          {LINES.map(([from, to]) => (
            <line
              key={from + to}
              x1={ORION[from][0]}
              y1={ORION[from][1]}
              x2={ORION[to][0]}
              y2={ORION[to][1]}
              className="stroke-constellation/70"
              strokeWidth="0.8"
            />
          ))}
          {Object.entries(ORION).map(([name, [x, y]]) => (
            <circle key={name} cx={x} cy={y} r="2.2" className="fill-white" />
          ))}
        </g>
        <circle className="tap-demo-ring fill-none stroke-accent" r="14" strokeWidth="2" />
        <g className="tap-demo-card">
          <rect width="112" height="92" rx="9" className="fill-surface stroke-ink/25" />
          <rect x="10" y="11" width="46" height="6" rx="3" className="fill-ink" />
          <rect x="10" y="22" width="30" height="4" rx="2" className="fill-muted/70" />
          <path d="M0 34h112" className="stroke-ink/15" />
          <rect x="10" y="43" width="42" height="13" rx="4" className="fill-accent" />
          <rect x="10" y="66" width="86" height="4" rx="2" className="fill-muted/60" />
          <rect x="10" y="76" width="64" height="4" rx="2" className="fill-muted/60" />
        </g>
        <path
          className="tap-demo-pointer fill-white stroke-black"
          d="M0 0v15l4-3.4 2.6 6 2.9-1.3-2.6-5.8H12Z"
          strokeLinejoin="round"
        />
      </svg>
      {!prefersReducedMotion() && (
        <Button look="other" onClick={() => setPlays(plays + 1)}>
          {text.tour.tap.again}
        </Button>
      )}
    </div>
  )
}
