import { listCameras } from '../../data/cameras/cameras.ts'
import { useCameraStore } from '../../store/camera-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { Button } from '../Button.tsx'
import { Dialog } from '../Dialog.tsx'
import { CameraIcon } from '../icons.tsx'
import { OnlyNow } from './OnlyNow.tsx'
import { useCameraWords } from './useCameraWords.ts'

/** Every Onboard Camera, whether or not its satellite is Overhead or has been downloaded. */
export function CamerasDialog({ onClose }: { onClose: () => void }) {
  const isKidMode = useSettingsStore((state) => state.kidMode)
  const isLive = useClockStore(({ clock }) => clock.mode === 'live')
  const show = useCameraStore((state) => state.show)
  const words = useCameraWords()
  return (
    <Dialog name="cameras" title={words.title} onClose={onClose}>
      {(close) => (
        <>
          {isLive ? <p>{words.intro}</p> : <OnlyNow words={words.onlyNow} />}
          <ul className="flex flex-col gap-3">
            {listCameras(isKidMode).map(({ name, shows }) => (
              <li key={name} className="flex flex-col gap-2 rounded-xl bg-raised p-4">
                <div>
                  <p className="text-sm text-muted">{words.kinds[shows]}</p>
                  <p>{words.about[name]}</p>
                </div>
                {isLive && (
                  <Button
                    look="other"
                    onClick={() => {
                      // First, so that the focus goes back to the menu's button, and returns there.
                      close()
                      show(name)
                    }}
                  >
                    <CameraIcon className="cramped:hidden" />
                    {words.openNamed[name]}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {isKidMode && <p className="text-sm text-muted">{words.notForKids}</p>}
        </>
      )}
    </Dialog>
  )
}
