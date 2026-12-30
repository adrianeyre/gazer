import { useEffect, useMemo, type RefObject } from 'react'
import type { Vector3 } from 'three'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'

/** Enough for two orbits of any satellite. */
const MOST_PIECES = 1200

interface Props {
  line: RefObject<LineSegments2 | null>
  colour: string
  /** In pixels. */
  width: number
}

/** A line of any width, which the Earth hides when it is in the way. `drawLine` says where it goes. */
export function ThickLine({ line, colour, width }: Props) {
  const object = useMemo(() => {
    const geometry = new LineSegmentsGeometry()
    geometry.setPositions(new Float32Array(MOST_PIECES * 6))
    geometry.instanceCount = 0
    const made = new LineSegments2(geometry, new LineMaterial({ color: colour, linewidth: width }))
    // It moves, so bounds worked out once would hide it wrongly.
    made.frustumCulled = false
    return made
  }, [colour, width])

  useEffect(
    () => () => {
      object.geometry.dispose()
      object.material.dispose()
    },
    [object],
  )

  return <primitive ref={line} object={object} />
}

/** Puts a line through these points. A dashed one leaves out every other piece. */
export function drawLine(line: LineSegments2, points: readonly Vector3[], isDashed = false) {
  const { geometry } = line
  const start = geometry.getAttribute('instanceStart')
  if (!('data' in start)) return
  const { array } = start.data
  let pieces = 0
  for (let index = 1; index < points.length && pieces < MOST_PIECES; index += 1) {
    if (isDashed && index % 2 === 0) continue
    points[index - 1]?.toArray(array, pieces * 6)
    points[index]?.toArray(array, pieces * 6 + 3)
    pieces += 1
  }
  start.data.needsUpdate = true
  geometry.instanceCount = pieces
  line.visible = pieces > 0
}
