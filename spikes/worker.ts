import type { SatelliteGroup } from '../src/data/satellites/celestrak.ts'
import { createOrbitalDataSource } from '../src/data/satellites/orbital-data-source.ts'
import {
  findInSky,
  ISS_CATALOGUE_NUMBER,
  readSatellites,
} from '../src/data/satellites/satellite.ts'
import { createBrowserStore } from '../src/data/store.ts'
import { measure } from './benchmark.ts'
import { GREENWICH, type Answer, type Task } from './messages.ts'

const { getGroup } = createOrbitalDataSource(createBrowserStore())

// oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no origin to give
const answer = (message: Answer) => self.postMessage(message)

self.addEventListener('message', ({ data: task }: MessageEvent<Task>) => {
  const work = task === 'track-iss' ? trackIss() : measureCatalogue()
  work.catch((error: unknown) => answer({ task, error: String(error) }))
})

async function trackIss() {
  const { csv, fetchedAt } = await download('stations')
  const iss = readSatellites(csv).find(
    ({ catalogueNumber }) => catalogueNumber === ISS_CATALOGUE_NUMBER,
  )
  if (!iss) throw new Error('The stations group has no ISS')

  const report = () => {
    const time = new Date()
    answer({ task: 'track-iss', time, fetchedAt, position: findInSky(iss, GREENWICH, time) })
  }
  report()
  setInterval(report, 1000)
}

async function measureCatalogue() {
  const { csv } = await download('active')
  answer({ task: 'measure', table: await measure(csv, GREENWICH) })
}

async function download(group: SatelliteGroup) {
  const result = await getGroup(group)
  if (result.status === 'ok') return result
  const retryAt = new Date(result.retryAt).toISOString()
  throw new Error(`CelesTrak: ${result.lastError ?? 'no answer'}. Try again after ${retryAt}`)
}
