import { isOld, isUsableAt, wholeDays } from '../data/satellites/data-age.ts'
import { formatTime } from './aircraft-status.ts'
import type { SatelliteStore } from '../store/satellite-store.ts'
import { text } from '../text/text.ts'

/** A problem with satellites. The kind stays the same while the words change, as days go by. */
export interface SatelliteNote {
  kind: 'unavailable' | 'stopped' | 'hidden' | 'scrubbed' | 'no-catalogue' | 'old'
  words: string
}

/** What to tell people about satellites, or null if all is well or they are still loading. */
export function describeSatellites(
  {
    fetchedAt,
    isUnavailable,
    hasStopped,
    catalogueRetryAt,
  }: Pick<SatelliteStore, 'fetchedAt' | 'isUnavailable' | 'hasStopped' | 'catalogueRetryAt'>,
  { isLive, time, now }: { isLive: boolean; time: number; now: number },
): SatelliteNote | null {
  const words = text.satellites
  if (hasStopped) return { kind: 'stopped', words: words.stopped }
  if (isUnavailable) return { kind: 'unavailable', words: words.unavailable }
  const downloads = Object.values(fetchedAt)
  if (downloads.length === 0) return null

  const tooFar = downloads.filter((download) => !isUsableAt(download, time))
  if (tooFar.length > 0) {
    const which = tooFar.length === downloads.length ? words.all : words.some
    return isLive
      ? { kind: 'hidden', words: words.hiddenLive(which) }
      : { kind: 'scrubbed', words: words.hiddenScrubbed(which) }
  }
  if (catalogueRetryAt !== null) {
    return { kind: 'no-catalogue', words: words.noCatalogue(formatTime(catalogueRetryAt)) }
  }
  const oldest = Math.min(...downloads)
  return isOld(oldest, now) ? { kind: 'old', words: words.old(wholeDays(now - oldest)) } : null
}
