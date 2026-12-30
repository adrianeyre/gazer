import { useSettingsStore } from '../../store/settings-store.ts'
import { text } from '../../text/text.ts'

/** What Onboard Cameras say, in simpler words in Kid mode. */
export function useCameraWords() {
  const isKidMode = useSettingsStore((state) => state.kidMode)
  return isKidMode ? { ...text.cameras, ...text.camerasForKids } : text.cameras
}
