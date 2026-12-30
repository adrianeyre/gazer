import type { SkyPosition } from '../src/astro/sky-position.ts'

/** What the page asks the worker to do. `track-iss` sends an answer every second from then on. */
export type Task = 'track-iss' | 'measure'

export type Answer =
  | { task: 'track-iss'; time: Date; fetchedAt: number; position: SkyPosition | null }
  | { task: 'measure'; table: string }
  | { task: Task; error: string }

/** The Royal Observatory. A fixed, public place, so that nobody's own location is used. */
export const GREENWICH = { latitude: 51.4779, longitude: -0.0015, heightKm: 0.046 }
