import type { RefObject } from 'react'
import type { AmbientLight, DirectionalLight, Object3D } from 'three'

/** A part of a simple satellite: where its middle is, and its size, along X, Y and Z. */
interface Part {
  at: readonly [number, number, number]
  size: readonly [number, number, number]
  colour: string
}

const PARTS: readonly Part[] = [
  { at: [0, 0, 0], size: [0.28, 0.34, 0.28], colour: '#c89a45' },
  { at: [0, 0, 0.6], size: [0.26, 0.012, 0.76], colour: '#27396f' },
  { at: [0, 0, -0.6], size: [0.26, 0.012, 0.76], colour: '#27396f' },
]
/** How sharp shadows are, in pixels across the whole satellite. */
const SHADOW_SIZE = 2048

interface Props {
  /** Null until it has loaded, and if it cannot be. */
  model: Object3D | null
  sunlight: RefObject<DirectionalLight | null>
  ambient: RefObject<AmbientLight | null>
}

/** A satellite and what lights it. Until the model has loaded, a few boxes stand in for it. */
export function SatelliteModel({ model, sunlight, ambient }: Props) {
  return (
    <>
      <directionalLight
        ref={sunlight}
        castShadow
        shadow-mapSize={[SHADOW_SIZE, SHADOW_SIZE]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.003}
      >
        {/* Just around the satellite, which reaches 1 from the middle. */}
        <orthographicCamera attach="shadow-camera" args={[-1.05, 1.05, 1.05, -1.05, 8, 12]} />
      </directionalLight>
      <ambientLight ref={ambient} />
      {model ? (
        <primitive object={model} />
      ) : (
        PARTS.map(({ at, size, colour }) => (
          <mesh key={at.join()} position={[...at]}>
            <boxGeometry args={[...size]} />
            <meshLambertMaterial color={colour} />
          </mesh>
        ))
      )}
    </>
  )
}
