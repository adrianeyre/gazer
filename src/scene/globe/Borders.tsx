import { useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { LineMaterial } from 'three/addons/lines/LineMaterial.js'
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js'
import type { LandMap } from '../../data/landmarks/land-map.ts'
import type { Line } from '../../data/landmarks/shape-format.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { shownLandmark, useLandmarkStore } from '../../store/landmark-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useObserverFrame } from '../useObserverFrame.ts'
import { pixelsPerUnit } from './globe-space.ts'
import { linesToPairs } from './land-lines.ts'

/** Just above the coasts, and what is picked out just above the borders. */
const BORDER_HEIGHT_KM = 5
const PICKED_HEIGHT_KM = 6
/** The dashes of a disputed border and the gaps between them, in pixels. */
const DASH = 5
const GAP = 4

const BORDER = { color: '#fff3d6', linewidth: 1.25, transparent: true, opacity: 0.8 }
const DISPUTED = { ...BORDER, linewidth: 1.75, opacity: 1, dashed: true }
/** A dark line under a light one shows on snow and on the night side. */
const PICKED_UNDER = { color: '#0b1026', linewidth: 5, transparent: true, opacity: 0.75 }
const PICKED = { color: '#ffd54a', linewidth: 2.5, transparent: true }

/** The borders between lands, and a thick line round the Landmark that is picked out. */
export function Borders() {
  const map = useLandmarkStore((state) => state.map)
  const picked = useLandmarkStore(shownLandmark)
  const areBordersOn = useLayerStore((state) => state.borders)
  return (
    <>
      {map && areBordersOn && <BorderLines map={map} />}
      {map && picked !== null && <Outline key={picked} lines={map.shapes.get(picked)?.outline} />}
    </>
  )
}

const linesOf = (map: LandMap, isDisputed: boolean) =>
  map.borders.filter((border) => border.isDisputed === isDisputed).map(({ line }) => line)

function BorderLines({ map }: { map: LandMap }) {
  const size = useThree((state) => state.size)
  const settled = useGroundLines(
    useMemo(() => linesOf(map, false), [map]),
    BORDER,
    BORDER_HEIGHT_KM,
  )
  const disputed = useGroundLines(
    useMemo(() => linesOf(map, true), [map]),
    DISPUTED,
    BORDER_HEIGHT_KM,
  )
  const dashed = useRef<LineSegments2>(null)

  useObserverFrame(() => {
    if (!dashed.current) return
    // The dashes stay the same size on the screen.
    const pixel = 1 / pixelsPerUnit(useGlobeStore.getState().look.altitude, size)
    dashed.current.material.dashSize = DASH * pixel
    dashed.current.material.gapSize = GAP * pixel
  })

  return (
    <>
      <primitive object={settled} renderOrder={-1} />
      <primitive ref={dashed} object={disputed} renderOrder={-1} />
    </>
  )
}
const NO_LINES: readonly Line[] = []

function Outline({ lines = NO_LINES }: { lines: readonly Line[] | undefined }) {
  const under = useGroundLines(lines, PICKED_UNDER, PICKED_HEIGHT_KM)
  const over = useGroundLines(lines, PICKED, PICKED_HEIGHT_KM)
  return (
    <>
      <primitive object={under} renderOrder={-0.5} />
      <primitive object={over} renderOrder={-0.4} />
    </>
  )
}

/** Lines over the ground. They never move, so they are made once. */
function useGroundLines(
  lines: readonly Line[],
  look: ConstructorParameters<typeof LineMaterial>[0],
  heightKm: number,
) {
  const invalidate = useThree((state) => state.invalidate)
  const object = useMemo(() => {
    const geometry = new LineSegmentsGeometry()
    geometry.setPositions(linesToPairs(lines, heightKm))
    const made = new LineSegments2(geometry, new LineMaterial({ ...look, depthWrite: false }))
    if (look?.dashed) made.computeLineDistances()
    made.frustumCulled = false
    return made
  }, [heightKm, lines, look])

  useEffect(() => {
    invalidate()
    return () => {
      object.geometry.dispose()
      object.material.dispose()
      invalidate()
    }
  }, [invalidate, object])
  return object
}
