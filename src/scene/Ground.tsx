import { useRef } from 'react'
import { BackSide, type MeshBasicMaterial } from 'three'
import { GROUND_SHAPE } from './scene-space.ts'
import { skyColours } from './sky-colours.ts'
import { useObserverFrame } from './useObserverFrame.ts'

/**
 * Fills the view below the horizon. It is nearer than any Sky Object, so the depth test hides those
 * that are not Overhead, and cuts one that is rising or setting exactly at the horizon.
 */
export function Ground() {
  const material = useRef<MeshBasicMaterial>(null)

  useObserverFrame(({ sun }) => {
    material.current?.color.copy(skyColours(sun.elevation).ground)
  })

  return (
    <mesh>
      <sphereGeometry args={[...GROUND_SHAPE]} />
      <meshBasicMaterial ref={material} side={BackSide} />
    </mesh>
  )
}
