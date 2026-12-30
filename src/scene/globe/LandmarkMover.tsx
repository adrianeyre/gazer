import { useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import type { Position } from '../../astro/place.ts'
import { useAimStore } from '../../store/aim-store.ts'
import { findCity, useCityStore } from '../../store/city-store.ts'
import { useGlobeStore, type GlobeTarget } from '../../store/globe-store.ts'
import { shownLandmark, useLandmarkStore } from '../../store/landmark-store.ts'
import { findFreeArea, type Rect } from '../free-area.ts'
import { frameLandmark, isStillAt } from './frame-landmark.ts'

/** The quiz shows what is around a Country too, or nobody could tell where it is. */
const LOWEST_IN_QUIZ = 0.3
const middleOf = ({ x, y, width, height }: Rect): Rect => ({
  x: x + width / 5,
  y: y + height / 5,
  width: (width * 3) / 5,
  height: (height * 3) / 5,
})
/** How far above a City to stop, for whoever is not nearer already. */
const ABOVE_CITY = 0.3

/** Turns and zooms the globe until the Landmark that is picked out fits beside its card. */
export function LandmarkMover() {
  const canvas = useThree((state) => state.gl.domElement)
  const get = useThree((state) => state.get)
  const isLit = useLandmarkStore(({ lit }) => lit !== null)
  const shown = useLandmarkStore(shownLandmark)
  const shape = useLandmarkStore(({ map }) => (shown === null ? undefined : map?.shapes.get(shown)))
  // It must not change when the list arrives while a Country is picked out, or the globe would turn.
  const city = useCityStore((state) => findCity(shown, state))

  useEffect(() => {
    if (!shape && !city) return undefined
    const nearest = Math.min(ABOVE_CITY, useGlobeStore.getState().look.altitude)
    let target: GlobeTarget | null = null
    const frame = () => {
      const { turn, look, turnTo } = useGlobeStore.getState()
      // Someone who has moved the globe since then wants it where it is.
      if (target && (turn ? turn.to !== target : !isStillAt(look, target))) return
      const { size } = get()
      const free = findFreeArea(canvas, size)
      const framed = shape
        ? isLit
          ? frameLandmark(shape, size, middleOf(free), LOWEST_IN_QUIZ)
          : frameLandmark(shape, size, free)
        : city && frameLandmark(asPoint(city), size, free, nearest)
      if (!framed) return
      useAimStore.getState().stop()
      target = { ...framed, isExact: true }
      turnTo(target)
    }
    // It calls once the card is on the page, and again when the facts make it taller.
    const observer = new ResizeObserver(frame)
    const findCard = () => {
      const card = document.querySelector('[data-card]')
      if (card) observer.observe(card)
      // The quiz has no card. Any other may still be downloading.
      else if (isLit) frame()
      else wait = requestAnimationFrame(findCard)
    }
    let wait = requestAnimationFrame(findCard)
    return () => {
      cancelAnimationFrame(wait)
      observer.disconnect()
    }
  }, [canvas, city, get, isLit, shape])
  return null
}

const asPoint = ({ longitude, latitude }: Position) => ({
  rings: [{ line: [longitude, latitude] }],
})
