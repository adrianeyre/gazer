import { useEffect } from 'react'
import { useClockStore } from '../store/clock-store.ts'
import { useLayerStore } from '../store/layer-store.ts'
import { useNoticeStore } from '../store/notice-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { useSatelliteStore } from '../store/satellite-store.ts'
import { text } from '../text/text.ts'
import { HudButton } from './HudButton.tsx'
import { Notice } from './Notice.tsx'
import { describeSatellites } from './satellite-status.ts'
import { useNow } from './useNow.ts'

/**
 * Says why satellites are missing or may be out of place. It shows nothing while all is well, or once
 * someone has closed it, until all has been well again or something else goes wrong.
 */
export function SatelliteStatus() {
  const hasPlace = useObserverStore(({ place }) => place !== null)
  const isLive = useClockStore(({ clock }) => clock.mode === 'live')
  const time = useClockStore((state) => state.time)
  const fetchedAt = useSatelliteStore((state) => state.fetchedAt)
  const isUnavailable = useSatelliteStore((state) => state.isUnavailable)
  const hasStopped = useSatelliteStore((state) => state.hasStopped)
  const catalogueRetryAt = useSatelliteStore((state) => state.catalogueRetryAt)
  const isOn = useLayerStore((state) => state.satellites)
  const now = useNow()
  const { closed, close, startAgain } = useNoticeStore()

  const note = describeSatellites(
    { fetchedAt, isUnavailable, hasStopped, catalogueRetryAt },
    { isLive, time: time.getTime(), now },
  )
  const isWell = note === null

  useEffect(() => {
    // Only then is the same message news again. Switching satellites off, or looking at another
    // time, puts nothing right.
    if (isWell) startAgain()
  }, [isWell, startAgain])

  return (
    <Notice>
      {note && hasPlace && isOn && !closed.includes(note.kind) && (
        <>
          <p>{note.words}</p>
          <HudButton className="min-h-11" onClick={() => close(note.kind)}>
            {text.close}
          </HudButton>
        </>
      )}
    </Notice>
  )
}
