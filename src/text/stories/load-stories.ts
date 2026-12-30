import { continentOf, type ContinentId, type LandmarkId } from '../../data/landmarks/landmarks.ts'
import type { Story } from './story.ts'

type Stories = Partial<Readonly<Record<LandmarkId, Story>>>

/** A file for each continent, by its identity. One that is not written yet has none. */
const FILES = import.meta.glob<string>('./*.json', {
  query: '?url',
  import: 'default',
  eager: true,
})

const TIMEOUT_MS = 30_000

const loaded = new Map<ContinentId, Promise<Stories>>()

/**
 * Gets the story of a Landmark, or null if it has none. The stories of a whole continent are
 * downloaded together, once. After a failure, the next call tries again. A City needs the Country or
 * Territory that it is in as well, to say which continent that is.
 */
export async function loadStory(id: LandmarkId, land: LandmarkId = id): Promise<Story | null> {
  const continent = continentOf(land)
  const url = continent && FILES[`./${continent}.json`]
  if (!continent || !url) return null
  let stories = loaded.get(continent)
  if (!stories) {
    stories = download(url)
    loaded.set(continent, stories)
    stories.catch(() => loaded.delete(continent))
  }
  return (await stories)[id] ?? null
}

async function download(url: string): Promise<Stories> {
  const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`The stories gave HTTP ${response.status}`)
  const stories: Stories = await response.json()
  return stories
}
