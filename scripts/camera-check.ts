import {
  goesUrl,
  type GoesName,
  type PictureWidth,
  type StreamName,
} from '../src/data/cameras/addresses.ts'
import { recentScans } from '../src/data/cameras/goes-times.ts'

/** What is checked, by the name that a report gives it. */
export const STREAMS_TO_CHECK: readonly { stream: StreamName; name: string }[] = [
  { stream: 'inside', name: 'ISS, “Inside and outside”' },
  { stream: 'forward', name: 'ISS, “Looking forward”' },
]
export const PICTURES_TO_CHECK: readonly { satellite: GoesName; name: string }[] = [
  { satellite: 'goes-19', name: 'GOES-19' },
  { satellite: 'goes-18', name: 'GOES-18' },
]

/** What is wrong with a camera, or null if it works. */
export type Problem = string | null

const DAY = 86_400_000

/** The parts that matter of what YouTube tells its own player. */
interface Playability {
  status?: string
  reason?: string
  playableInEmbed?: boolean
  liveStreamability?: unknown
  errorScreen?: {
    playerInterstitialRenderer?: {
      content?: { interstitialViewModel?: { description?: { content?: string } } }
    }
  }
}

/**
 * Judges the page that goes into Gazer's frame. It has no documented form, but anything better needs a
 * key. If YouTube changes it, this says that it cannot tell, which is a problem too.
 */
export function judgePlayer(status: number, page: string): Problem {
  if (status !== 200) return `YouTube answered with status ${status}.`
  const playability = readPlayability(page)
  if (!playability?.status) {
    return 'YouTube’s player no longer says whether it can play, so this check cannot tell. Look by hand, and mend `scripts/camera-check.ts`.'
  }
  if (playability.status !== 'OK') {
    const { interstitialViewModel } =
      playability.errorScreen?.playerInterstitialRenderer?.content ?? {}
    const why = new Set([playability.reason, interstitialViewModel?.description?.content])
    const said = [...why].filter(Boolean).join(' ')
    return `YouTube will not play it: ${playability.status}. ${said}`.trim()
  }
  if (playability.playableInEmbed !== true) return 'It may not be played on other sites.'
  if (!playability.liveStreamability) return 'It is a recording, and not live.'
  return null
}

/** It is JSON, in a string, in JSON, in a script. */
function readPlayability(page: string): Playability | undefined {
  const [, literal] = /"embedded_player_response":("(?:[^"\\]|\\.)*")/.exec(page) ?? []
  if (!literal) return undefined
  try {
    const json: string = JSON.parse(literal)
    const response: { previewPlayabilityStatus?: Playability } = JSON.parse(json)
    return response.previewPlayabilityStatus
  } catch {
    return undefined
  }
}

/** What a server says about a picture, without the picture. */
export interface Answer {
  status: number
  type: string | null
  lastModified: string | null
}

/** Judges the picture that NOAA always keeps under the same name. */
export function judgePicture({ status, type, lastModified }: Answer, now: number): Problem {
  if (status !== 200) return `NOAA answered with status ${status}.`
  if (!type?.startsWith('image/')) return `NOAA sent ${type ?? 'something'} instead of a picture.`
  const changed = Date.parse(lastModified ?? '')
  if (Number.isNaN(changed)) return 'NOAA no longer says when the picture changed.'
  const hours = Math.floor((now - changed) / 3_600_000)
  return now - changed < DAY ? null : `The latest picture is ${hours} hours old.`
}

/**
 * Where that same picture should be under the time of its scan, which is how Gazer asks for it. Any of
 * them will do. NOAA writes both names at nearly the same moment, so allow a little more.
 */
export const datedNames = (satellite: GoesName, width: PictureWidth, lastModified: string) =>
  recentScans(Date.parse(lastModified) + 5 * 60_000).map((scan) => goesUrl(satellite, width, scan))

/** How many times in a row each camera has failed. One that works is left out. */
export type Failures = Readonly<Record<string, number>>

/** Counts another day. Whatever has failed twice or more is reported, because once may be a blip. */
export function countFailures(
  before: Failures,
  problems: ReadonlyMap<string, Problem>,
): { failures: Failures; toReport: string[] } {
  const failures = Object.fromEntries(
    [...problems]
      .filter(([, problem]) => problem !== null)
      .map(([name]) => [name, (before[name] ?? 0) + 1]),
  )
  return { failures, toReport: Object.keys(failures).filter((name) => (failures[name] ?? 0) >= 2) }
}

export const makeTitle = (name: string) => `Onboard Camera not working: ${name}`
