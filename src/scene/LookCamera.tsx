import { useFrame, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import { PerspectiveCamera } from 'three'
import { useLookStore } from '../store/look-store.ts'
import { pointCamera } from './scene-space.ts'

/** Points the camera where the Observer is looking, and zooms it, before anything else is drawn. */
export function LookCamera() {
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => useLookStore.subscribe(() => invalidate()), [invalidate])

  useFrame(({ camera }) => {
    if (!(camera instanceof PerspectiveCamera)) return
    const { direction, roll, fieldOfView } = useLookStore.getState()
    pointCamera(camera, direction, fieldOfView, roll)
  })

  return null
}
