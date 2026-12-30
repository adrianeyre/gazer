import { useAircraftStore } from '../store/aircraft-store.ts'
import { usePlanesNoticeStore } from '../store/planes-notice-store.ts'
import { useTourStore } from '../store/tour-store.ts'
import { text } from '../text/text.ts'
import { HudButton } from './HudButton.tsx'
import { Notice } from './Notice.tsx'

/** Says once, when the first planes arrive, whose they are and that they run out each day. It waits
 * its turn behind other messages. */
export function PlanesNotice({ isWaiting = false }: { isWaiting?: boolean }) {
  const { isRead, dismiss } = usePlanesNoticeStore()
  const hasAnswer = useAircraftStore(({ answeredAt }) => answeredAt !== null)
  const isTourOpen = useTourStore((state) => state.isOpen)
  return (
    <Notice>
      {hasAnswer && !isRead && !isTourOpen && !isWaiting && (
        <>
          <p>{text.planesNotice.about}</p>
          <HudButton className="min-h-11" onClick={dismiss}>
            {text.planesNotice.close}
          </HudButton>
        </>
      )}
    </Notice>
  )
}
