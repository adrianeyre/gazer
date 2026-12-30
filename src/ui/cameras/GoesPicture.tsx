import { useEffect } from 'react'
import type { GoesName } from '../../data/cameras/addresses.ts'
import { LOOK_EVERY, OLD_AFTER } from '../../data/cameras/goes-times.ts'
import { isSavingData } from '../../data/device-saving.ts'
import { mayLook, useGoesStore, waitToLook, type Picture } from '../../store/goes-store.ts'
import { Button } from '../Button.tsx'
import { daysBetween, formatDate, formatHours, formatHoursAndZone } from '../format-time.ts'
import { useIsHidden } from '../useIsHidden.ts'
import { useIsOnline } from '../useIsOnline.ts'
import { useNow } from '../useNow.ts'
import { useTimeZone } from '../useTimeZone.ts'
import { text } from '../../text/text.ts'
import { useCameraWords } from './useCameraWords.ts'

/** The latest picture of the whole Earth from one of the GOES satellites. */
export function GoesPicture({ satellite, picture }: { satellite: GoesName; picture: string }) {
  const pictures = useGoesStore((state) => state.pictures[satellite])
  const look = useGoesStore((state) => state.look)
  const leave = useGoesStore((state) => state.leave)
  const isOnline = useIsOnline()
  const now = useNow()
  const timeZone = useTimeZone()
  const words = useCameraWords()
  const isSaving = isSavingData()
  const { picture: shown, isLooking, lookedAt, result } = pictures
  useLooking(satellite, isSaving)
  useEffect(() => () => leave(satellite), [leave, satellite])

  const canLook = isOnline && mayLook(pictures, now)
  const nextLook = formatHours(new Date((lookedAt ?? now) + LOOK_EVERY), timeZone)
  const retry = isSaving ? words.nextLook(nextLook) : words.willLook(nextLook)

  let message = ''
  if (!isOnline) message = words.offline
  else if (isLooking) message = words.loading
  else if (result === 'failed') message = `${shown ? words.failedToRefresh : words.failed} ${retry}`
  else if (result === 'same') message = words.stillLatest

  return (
    <>
      {shown && (
        <div className={`@container-size aspect-[4/3] ${picture}`}>
          {/* As large as the picture, so that nothing beside it turns red. */}
          <div className="red-picture mx-auto size-[min(100cqw,100cqh)]">
            <img src={shown.url} alt={words.views[satellite]} className="block size-full" />
          </div>
        </div>
      )}
      <output className={message ? '' : 'sr-only'}>{message}</output>
      {shown && <Age picture={shown} now={now} timeZone={timeZone} />}
      <div className="flex flex-wrap gap-2">
        <Button look="other" disabled={!canLook} onClick={() => void look(satellite)}>
          {words.lookNow}
        </Button>
        {shown && (
          <Button
            look="other"
            disabled={!canLook}
            onClick={() => void look(satellite, shown.width === 678 ? 1808 : 678)}
          >
            {shown.width === 678 ? words.larger : words.smaller}
          </Button>
        )}
      </div>
      {isSaving && <p className="text-muted">{words.saving}</p>}
      <p className="text-muted">{words.notForForecasts}</p>
      <p className="text-muted">{words.pictureSource}</p>
    </>
  )
}

/** Looks as the window opens, and every ten minutes after that while somebody can see it. */
function useLooking(satellite: GoesName, isSaving: boolean) {
  const pictures = useGoesStore((state) => state.pictures[satellite])
  const look = useGoesStore((state) => state.look)
  const isOnline = useIsOnline()
  const isHidden = useIsHidden()

  useEffect(() => {
    if (!isOnline || isHidden || pictures.isLooking) return undefined
    const wait = waitToLook(pictures, Date.now())
    // Only the first look goes by itself then.
    if (isSaving && pictures.lookedAt !== null) return undefined
    const timer = setTimeout(() => void look(satellite), wait)
    return () => clearTimeout(timer)
  }, [satellite, isSaving, isOnline, isHidden, pictures, look])
}

/** When the picture was taken, in the time zone of the place, and whether that was long ago. */
function Age({
  picture: { scannedAt },
  now,
  timeZone,
}: {
  picture: Picture
  now: number
  timeZone: string | undefined
}) {
  const words = useCameraWords()
  if (scannedAt === null) return <p className="font-semibold text-problem">{words.oldAndUndated}</p>
  const taken = new Date(scannedAt)
  const isToday = daysBetween(taken, new Date(now), timeZone) === 0
  const hours = formatHoursAndZone(taken, timeZone)
  const minutes = Math.max(0, Math.floor((now - scannedAt) / 60_000))
  const ago = minutes < 60 ? words.minutesAgo(minutes) : words.hoursAgo(Math.floor(minutes / 60))
  return (
    <div>
      <p>
        {words.taken(
          isToday ? words.today(hours) : text.times.dateAndTime(formatDate(taken, timeZone), hours),
          minutes === 0 ? words.justNow : ago,
        )}
      </p>
      {now - scannedAt > OLD_AFTER && <p className="font-semibold text-problem">{words.old}</p>}
    </div>
  )
}
