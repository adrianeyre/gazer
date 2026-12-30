import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { Quaternion } from 'three'
import { magneticDeclination } from '../astro/magnetic-north.ts'
import { useLookStore } from '../store/look-store.ts'
import { useObserverStore, type NamedPlace } from '../store/observer-store.ts'
import { usePhoneStore } from '../store/phone-store.ts'
import { easeAttitude, toView } from './phone-direction.ts'

/** Turns the view to where the phone points, while that is on. Goes before `LookCamera`. */
export function PhoneSteering() {
  const invalidate = useThree((state) => state.invalidate)
  const place = useObserverStore((state) => state.place)
  const declination = useMemo(() => declinationNow(place), [place])
  const shown = useRef<Quaternion | null>(null)

  useEffect(() => usePhoneStore.subscribe(() => invalidate()), [invalidate])

  useFrame((_, seconds) => {
    const { attitude, correction } = usePhoneStore.getState()
    if (!attitude) {
      shown.current = null
      return
    }
    shown.current = shown.current ? easeAttitude(shown.current, attitude, seconds * 1000) : attitude
    // Neither of these is smoothed: the page turns at once, and so should a correction.
    useLookStore.getState().follow(toView(shown.current, screenAngle(), declination + correction))
    // A phone held still may send nothing more, so carry on until the view has caught up.
    if (shown.current !== attitude) invalidate()
  })

  return null
}

/** Without a place, magnetic north has to do. */
const declinationNow = (place: NamedPlace | null) =>
  place ? magneticDeclination(place, new Date()) : 0

/** How far the page has turned to stay upright, in degrees. */
function screenAngle(): number {
  // iPhones before iOS 16.4 have only the older way to ask.
  const orientation: ScreenOrientation | undefined = window.screen.orientation
  // oxlint-disable-next-line typescript/no-deprecated
  return orientation?.angle ?? window.orientation ?? 0
}
