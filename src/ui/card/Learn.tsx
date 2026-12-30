import type { SkyObject } from '../../scene/sky-object.ts'
import { currentTime } from '../../store/clock-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { teach } from './learn.ts'
import { LessonView } from './LessonView.tsx'

/**
 * Everything there is to learn about a Sky Object. It brings a lot of words and the details of every
 * star, so it is downloaded only when the first card opens.
 */
export default function Learn({ object }: { object: SkyObject }) {
  // What it says comes from these too.
  useSettingsStore((state) => state.units)
  useSettingsStore((state) => state.kidMode)
  return <LessonView {...teach(object, currentTime())} />
}
