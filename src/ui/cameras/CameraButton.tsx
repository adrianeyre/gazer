import { findCamera } from '../../data/cameras/cameras.ts'
import type { SkyObject } from '../../scene/sky-object.ts'
import { useCameraStore } from '../../store/camera-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { Button } from '../Button.tsx'
import { CameraIcon } from '../icons.tsx'
import { OnlyNow } from './OnlyNow.tsx'
import { useCameraWords } from './useCameraWords.ts'

/** On the card of a satellite that has an Onboard Camera, and nothing on any other. */
export function CameraButton({ object }: { object: SkyObject }) {
  const isKidMode = useSettingsStore((state) => state.kidMode)
  const isLive = useClockStore(({ clock }) => clock.mode === 'live')
  const show = useCameraStore((state) => state.show)
  const words = useCameraWords()
  const camera =
    object.kind === 'satellite' ? findCamera(object.catalogueNumber, isKidMode) : undefined
  if (!camera) return null
  if (!isLive) return <OnlyNow words={words.onlyNow} />
  return (
    <Button look="other" onClick={() => show(camera.name)}>
      <CameraIcon className="cramped:hidden" />
      {words.open[camera.shows]}
    </Button>
  )
}
