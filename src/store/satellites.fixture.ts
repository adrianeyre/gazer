import { ISS_CATALOGUE_NUMBER, listSatellites } from '../data/satellites/satellite.ts'
import { sightAll } from '../data/satellites/sightings.fixture.ts'
import type { Place } from '../astro/place.ts'
import type { SatelliteAnswer } from '../data/satellites/messages.ts'
import STATIONS from '../data/satellites/stations.fixture.csv?raw'
import { createSatelliteWork } from '../workers/satellite-work.ts'
import { startSatellites, type SatelliteWorker } from './satellite-store.ts'

export const ISS = { kind: 'satellite', catalogueNumber: ISS_CATALOGUE_NUMBER } as const

/** The recorded orbits, as they would be had they been recorded at another time. */
export const atEpoch = (epoch: string, csv = STATIONS) =>
  csv.replaceAll(/2026-12-2\d[T\d:.]+/g, epoch)

/** Loads the recorded space stations, with a worker that answers at once. Gives back how to stop. */
export async function showStations(fetchedAt: number, csv = STATIONS): Promise<() => void> {
  const work = createSatelliteWork()
  let listen: ((event: { data: SatelliteAnswer }) => void) | undefined
  const worker = {
    postMessage: (task) => {
      const data = work(task)
      if (data) listen?.({ data })
    },
    addEventListener: (type: string, listener: NonNullable<typeof listen>) => {
      if (type === 'message') listen = listener
    },
    terminate: () => {},
  } as SatelliteWorker
  const stop = startSatellites({
    source: {
      getGroup: () => Promise.resolve({ status: 'ok', csv, fetchedAt, lastError: null }),
      release: () => Promise.resolve(),
    },
    startWorker: () => worker,
  })
  await Promise.resolve()
  await Promise.resolve()
  return stop
}

/** The first time after `from`, to the minute, when the ISS is, or is not, well above the horizon. */
export function whenIss(isHigh: boolean, place: Place, from: number): number {
  const all = listSatellites([{ csv: STATIONS, fetchedAt: from, group: 'stations' }])
  const iss = all.filter(({ catalogueNumber }) => catalogueNumber === ISS_CATALOGUE_NUMBER)
  for (let time = from; time < from + 86_400_000; time += 60_000) {
    const elevation = sightAll(iss, place, new Date(time))[0]?.position.elevation ?? 0
    if (isHigh ? elevation > 15 : elevation < -20) return time
  }
  throw new Error('No such time')
}
