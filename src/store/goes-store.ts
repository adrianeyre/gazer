import { create } from 'zustand'
import { goesUrl, type GoesName, type PictureWidth } from '../data/cameras/addresses.ts'
import { LOOK_EVERY, recentScans } from '../data/cameras/goes-times.ts'

export interface Picture {
  url: string
  width: PictureWidth
  /** When its scan began, or null if NOAA has none from the last hour, and this is an older one. */
  scannedAt: number | null
}

export interface GoesPictures {
  /** What to show, which stays while a newer one is looked for. */
  picture: Picture | null
  isLooking: boolean
  /** When the last look began. */
  lookedAt: number | null
  /** How that look ended. */
  result: 'found' | 'same' | 'failed' | null
}

export const NO_PICTURES: GoesPictures = {
  picture: null,
  isLooking: false,
  lookedAt: null,
  result: null,
}

/** How many milliseconds to wait before looking again by itself. */
export const waitToLook = ({ lookedAt }: GoesPictures, now: number) =>
  lookedAt === null ? 0 : Math.max(0, lookedAt + LOOK_EVERY - now)

/** Whether someone may look by hand. After a failure, that has to wait too. */
export const mayLook = (pictures: GoesPictures, now: number) =>
  !pictures.isLooking && (pictures.result !== 'failed' || waitToLook(pictures, now) === 0)

interface GoesStore {
  pictures: Readonly<Record<GoesName, GoesPictures>>
  /** Looks for a newer picture, or for the same one at another width. */
  look: (satellite: GoesName, width?: PictureWidth) => Promise<void>
  /** Gives up on a look, and forgets a large picture, because the next visit starts small. */
  leave: (satellite: GoesName) => void
}

/** What is being looked for, to give up on it. */
const looks = new Map<GoesName, AbortController>()

/**
 * The latest pictures from the GOES satellites. They load as plain images, so that the Content
 * Security Policy need not let the site's code read anything from NOAA.
 */
export const useGoesStore = create<GoesStore>()((set, get) => {
  const change = (satellite: GoesName, changes: Partial<GoesPictures>) =>
    set(({ pictures }) => ({
      pictures: { ...pictures, [satellite]: { ...pictures[satellite], ...changes } },
    }))

  return {
    pictures: { 'goes-19': NO_PICTURES, 'goes-18': NO_PICTURES },
    look: async (satellite, width) => {
      const before = get().pictures[satellite]
      const now = Date.now()
      if (!mayLook(before, now)) return
      const { picture: shown } = before
      const wanted = width ?? shown?.width ?? 678
      const candidates = listCandidates(satellite, wanted, shown, now)
      if (candidates.length === 0) {
        change(satellite, { lookedAt: now, result: 'same' })
        return
      }

      const controller = new AbortController()
      looks.set(satellite, controller)
      change(satellite, { isLooking: true, lookedAt: now })
      const picture = await findFirst(candidates, controller.signal)
      if (controller.signal.aborted) return
      looks.delete(satellite)
      change(
        satellite,
        picture
          ? { isLooking: false, picture, result: 'found' }
          : { isLooking: false, result: 'failed' },
      )
    },
    leave: (satellite) => {
      const { picture, isLooking, result } = get().pictures[satellite]
      if (isLooking) {
        looks.get(satellite)?.abort()
        looks.delete(satellite)
        // That look does not count. A failure before it does not matter now, because it was long ago.
        change(satellite, { isLooking: false, lookedAt: null, result: null })
      }
      if (picture?.width !== 1808) return
      change(satellite, {
        picture: null,
        ...(result !== 'failed' && { lookedAt: null, result: null }),
      })
    },
  }
})

/** What to ask NOAA for, the best first. It does not say which it has, so some may be missing. */
function listCandidates(
  satellite: GoesName,
  width: PictureWidth,
  shown: Picture | null,
  now: number,
): Picture[] {
  const isResizing = shown?.width !== width
  const after = shown?.scannedAt ?? null
  const scans = recentScans(now).filter((scan) => after === null || scan > after)
  // The same picture will do at another width.
  if (after !== null && isResizing) scans.push(after)
  const dated = scans.map((scannedAt): Picture => ({
    url: goesUrl(satellite, width, scannedAt),
    width,
    scannedAt,
  }))
  if (after !== null) return dated
  return [...dated, { url: goesUrl(satellite, width), width, scannedAt: null }]
}

/** One at a time, so that nothing is downloaded that nobody will see. */
async function findFirst(
  candidates: readonly Picture[],
  signal: AbortSignal,
): Promise<Picture | null> {
  for (const picture of candidates) {
    // oxlint-disable-next-line no-await-in-loop -- each matters only if the one before is missing
    if (await canLoad(picture.url, signal)) return picture
    if (signal.aborted) return null
  }
  return null
}

function canLoad(url: string, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    const image = new Image()
    image.addEventListener('load', () => resolve(true))
    image.addEventListener('error', () => resolve(false))
    signal.addEventListener('abort', () => {
      // This stops the download.
      image.src = ''
      resolve(false)
    })
    image.src = url
  })
}
