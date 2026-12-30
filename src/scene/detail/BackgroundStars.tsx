import { useMemo, type RefObject } from 'react'
import { AdditiveBlending, MathUtils, type Points } from 'three'
import { toEcliptic } from '../../astro/orbits.ts'
import { STARS } from '../../data/catalogs/stars.ts'
import { starColour } from '../star-looks.ts'
import { starVector } from '../scene-space.ts'

const FAINTEST = 5.5
/** Beyond everything else, and nearer than the camera can see. */
const DISTANCE = 300

/** The real stars, on the axes of the Solar System View. They are far enough off to turn, not move. */
export function BackgroundStars({ points }: { points: RefObject<Points | null> }) {
  const { positions, colours } = useMemo(() => makeStars(), [])
  return (
    <points ref={points} frustumCulled={false} renderOrder={-5}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colours, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={2}
        sizeAttenuation={false}
        vertexColors
        blending={AdditiveBlending}
        // Not said to be transparent, or they would be drawn after the Earth and shine through it.
        depthWrite={false}
      />
    </points>
  )
}

function makeStars() {
  const bright = STARS.filter(({ magnitude }) => magnitude < FAINTEST)
  const anyTime = new Date(0)
  return {
    positions: new Float32Array(
      bright.flatMap((star) => {
        const { x, y, z } = toEcliptic(starVector(star), anyTime)
        return [y * DISTANCE, z * DISTANCE, x * DISTANCE]
      }),
    ),
    colours: new Float32Array(
      bright.flatMap(({ colourIndex, magnitude }) =>
        starColour(colourIndex)
          .multiplyScalar(MathUtils.clamp(0.9 - magnitude * 0.14, 0.1, 1))
          .toArray(),
      ),
    ),
  }
}
