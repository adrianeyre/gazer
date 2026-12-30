import type { BadgeId } from '../../data/spotted/badges.ts'
import CONSTELLATIONS from '../../data/badges/constellations.webp'
import FIRST_PLANE from '../../data/badges/first-plane.webp'
import FIVE_TYPES from '../../data/badges/five-types.webp'
import HELICOPTER from '../../data/badges/helicopter.webp'
import ISS from '../../data/badges/iss.webp'
import MOON from '../../data/badges/moon.webp'
import PLANETS from '../../data/badges/planets.webp'
import TEN_PLANES from '../../data/badges/ten-planes.webp'

/** Pictures of 3D models, which `scripts/draw-badges.py` makes. */
const PICTURES: Record<BadgeId, string> = {
  'first-plane': FIRST_PLANE,
  'ten-planes': TEN_PLANES,
  'five-types': FIVE_TYPES,
  helicopter: HELICOPTER,
  iss: ISS,
  moon: MOON,
  planets: PLANETS,
  constellations: CONSTELLATIONS,
}

interface Props {
  id: BadgeId
  /** Until it is, it is grey and dim. */
  isEarned: boolean
  className: string
}

/** The picture of a Badge. The words beside it say what it is, and whether it has been earned. */
export function BadgeArt({ id, isEarned, className }: Props) {
  const picture = PICTURES[id]
  return (
    <span className={`relative isolate block aspect-square shrink-0 ${className}`}>
      <img
        src={picture}
        alt=""
        width={640}
        height={640}
        decoding="async"
        draggable={false}
        className={`size-full ${isEarned ? '' : 'opacity-55 contrast-75 grayscale'}`}
      />
      {/* The red theme reddens the badge and nothing round it. */}
      <span
        className="red-tint absolute inset-0 mask-contain"
        style={{ maskImage: `url("${picture}")` }}
      />
    </span>
  )
}
