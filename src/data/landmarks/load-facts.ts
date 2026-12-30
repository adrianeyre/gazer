import type { LandmarkFacts } from './facts'
import FACTS_URL from './facts.json?url'

const TIMEOUT_MS = 30_000

let loaded: Promise<LandmarkFacts> | undefined

/** Gets the facts, which are downloaded once. After a failure, the next call tries again. */
export function loadLandFacts(): Promise<LandmarkFacts> {
  loaded ??= download().catch((error: unknown) => {
    loaded = undefined
    throw error
  })
  return loaded
}

async function download(): Promise<LandmarkFacts> {
  const response = await fetch(FACTS_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`The facts gave HTTP ${response.status}`)
  const facts: LandmarkFacts = await response.json()
  return facts
}
