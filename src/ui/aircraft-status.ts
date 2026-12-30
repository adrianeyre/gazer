import { FORGET_AFTER_MS, POLLING } from '../data/aircraft/aircraft-settings.ts'
import { HAS_PLANES } from '../data/features.ts'
import type { AircraftStore } from '../store/aircraft-store.ts'
import { text } from '../text/text.ts'

/** Long enough for a slow answer, or for a second try after a request that failed. */
const DELAYED_AFTER_MS = POLLING.slowIntervalMs + 15_000

export type AircraftState =
  /** This copy of the site has no planes. */
  | 'not-offered'
  | 'offline-without-planes'
  | 'scrubbed'
  /** By the filters. */
  | 'switched-off'
  /** The day's requests are used up. */
  | 'used-up'
  | 'offline'
  | 'looking'
  | 'unavailable'
  /** Planes still show, but have gone longer than usual without an update. */
  | 'delayed'
  | 'none'
  | 'showing'

/** What to tell people about aircraft. `shown` is how many the open view shows. */
export function findAircraftState(
  { answeredAt, problem }: Pick<AircraftStore, 'answeredAt' | 'problem'>,
  {
    isLive,
    isOn,
    isOnline,
    shown,
    now,
  }: { isLive: boolean; isOn: boolean; isOnline: boolean; shown: number; now: number },
): AircraftState {
  if (!HAS_PLANES) return isOnline ? 'not-offered' : 'offline-without-planes'
  if (!isOn) return 'switched-off'
  if (!isLive) return 'scrubbed'
  if (!isOnline) return 'offline'
  if (problem?.isQuotaUsedUp) return 'used-up'
  const age = answeredAt === null ? Infinity : now - answeredAt
  // By then, every plane has faded out.
  if (age > FORGET_AFTER_MS) return problem ? 'unavailable' : 'looking'
  if (problem && age > DELAYED_AFTER_MS) return 'delayed'
  return shown > 0 ? 'showing' : 'none'
}

/** What the words for a state depend on. */
export interface AircraftSituation {
  isGlobe: boolean
  retryAt: number
  now: number
}

const { announce: ANNOUNCE } = text.status

/** What a screen reader says when the state changes. */
const ANNOUNCEMENTS: Record<AircraftState, (situation: AircraftSituation) => string> = {
  'not-offered': () => ANNOUNCE.notOffered,
  'offline-without-planes': () => ANNOUNCE.offlineWithoutPlanes,
  scrubbed: () => ANNOUNCE.scrubbed,
  'switched-off': () => ANNOUNCE.switchedOff,
  offline: () => ANNOUNCE.offline,
  'used-up': ({ retryAt }) => ANNOUNCE.usedUp(formatTime(retryAt)),
  unavailable: () => ANNOUNCE.unavailable,
  delayed: () => ANNOUNCE.delayed,
  none: ({ isGlobe }) => (isGlobe ? ANNOUNCE.noneInRange : ANNOUNCE.none),
  showing: () => ANNOUNCE.showing,
  looking: () => '',
}

/** Says whether aircraft are showing and if not, why, in a few words that change only with the state. */
export const announceAircraft = (state: AircraftState, situation: AircraftSituation): string =>
  ANNOUNCEMENTS[state](situation)

export function formatTime(time: number): string {
  return new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const AGO = new Intl.RelativeTimeFormat(text.locale, { numeric: 'auto' })
const UNITS = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
] as const

/** Such as "3 minutes ago". */
export function formatAgo(time: number, now: number): string {
  const age = Math.max(0, now - time)
  const [unit, ms] = UNITS.find(([, size]) => age >= size) ?? (['second', 1000] as const)
  return AGO.format(-Math.floor(age / ms), unit)
}
