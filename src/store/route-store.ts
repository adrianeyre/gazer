import { create } from 'zustand'
import { adsbdb } from '../data/aircraft/adsbdb.ts'
import { HAS_ROUTES } from '../data/features.ts'
import type { UsualRoute } from '../data/aircraft/route.ts'
import { SourceError } from '../data/source.ts'

interface RouteStore {
  /** By callsign. Null while it is being looked up, and if nothing was found or the lookup failed. */
  routes: ReadonlyMap<string, UsualRoute | null>
}

/** The airlines and usual routes looked up since the page was loaded. They are not kept after that. */
export const useRouteStore = create<RouteStore>()(() => ({ routes: new Map() }))

const remember = (callsign: string, route: UsualRoute | null) =>
  useRouteStore.setState(({ routes }) => ({ routes: new Map(routes).set(callsign, route) }))

/**
 * Looks up a callsign, unless it has been looked up before. Call it only for an aircraft that someone
 * has picked out. It sends the callsign and nothing else.
 */
export async function lookUpRoute(callsign: string, { fetchRoute } = adsbdb): Promise<void> {
  if (!HAS_ROUTES || useRouteStore.getState().routes.has(callsign)) return
  remember(callsign, null)
  try {
    remember(callsign, await fetchRoute(callsign))
  } catch (error) {
    // The card does without, so there is nothing to tell anyone.
    if (!(error instanceof SourceError)) throw error
  }
}
