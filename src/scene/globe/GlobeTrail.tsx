import { useRef } from 'react'
import type { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { findTrail } from '../../store/satellite-store.ts'
import { isShown, useLayerStore } from '../../store/layer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useObserverFrame } from '../useObserverFrame.ts'
import { drawLine, ThickLine } from './ThickLine.tsx'
import { findTrailLines } from './trail-lines.ts'

const NOTHING = { orbit: [], before: [], after: [] }

/**
 * The orbit of the selected satellite, and its track over the ground: dashed where it has been, and
 * solid where it is going.
 */
export function GlobeTrail() {
  const orbit = useRef<LineSegments2>(null)
  const before = useRef<LineSegments2>(null)
  const after = useRef<LineSegments2>(null)

  useObserverFrame(({ time }) => {
    if (!orbit.current || !before.current || !after.current) return
    const { selected } = useSelectionStore.getState()
    const hasTrail = selected?.kind === 'satellite' && isShown(selected, useLayerStore.getState())
    const trail = hasTrail ? findTrail(selected.catalogueNumber, time) : null
    const lines = trail ? findTrailLines(trail, time.getTime()) : NOTHING
    drawLine(orbit.current, lines.orbit)
    drawLine(before.current, lines.before, true)
    drawLine(after.current, lines.after)
  })

  return (
    <>
      <ThickLine line={before} colour="#ffe28a" width={2} />
      <ThickLine line={after} colour="#ffe28a" width={2.5} />
      <ThickLine line={orbit} colour="#73ffcc" width={2} />
    </>
  )
}
