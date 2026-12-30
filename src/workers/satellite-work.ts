import type { SatelliteAnswer, SatelliteTask } from '../data/satellites/messages.ts'
import {
  listSatellites,
  sightSatellites,
  summariseOrbit,
  toSlices,
  type ListedSatellite,
  type SatelliteInfo,
} from '../data/satellites/satellite.ts'
import { traceTrail } from '../data/satellites/trail.ts'
import { createPassFinder } from '../data/satellites/visible-passes.ts'

/**
 * What the satellite worker does, apart from the messages. It remembers the satellites it loads. There
 * is no answer to a task from before the last load.
 */
export function createSatelliteWork(): (task: SatelliteTask) => SatelliteAnswer | null {
  let slices: ListedSatellite[][] = []
  let loaded = 0
  const findPasses = createPassFinder()
  const findOne = (catalogueNumber: number) =>
    slices.flatMap((slice) => slice.find((one) => one.catalogueNumber === catalogueNumber) ?? [])[0]

  return (task) => {
    const { load } = task
    if (task.type === 'load') {
      loaded = load
      slices = toSlices(listSatellites(task.downloads))
      return { type: 'loaded', load, slices: slices.map((slice) => slice.map(withoutOrbit)) }
    }
    if (load !== loaded) return null
    if (task.type === 'trail') {
      const { round, catalogueNumber, time } = task
      const trail = traceTrail(findOne(catalogueNumber), catalogueNumber, time)
      return { type: 'trailed', load, round, trail }
    }
    if (task.type === 'predict') {
      const { round, catalogueNumber, place, from } = task
      const prediction = findPasses(findOne(catalogueNumber), catalogueNumber, place, from)
      return { type: 'predicted', load, round, prediction }
    }
    const { slice, round, place, time } = task
    const sightings = sightSatellites(slices[slice] ?? [], place, new Date(time))
    return { type: 'sighted', load, slice, round, time, sightings }
  }
}

/** The page has no use for the orbits, which are by far the largest part. */
function withoutOrbit(satellite: ListedSatellite): SatelliteInfo {
  const { name, catalogueNumber, kind, isBright, fetchedAt } = satellite
  const path = summariseOrbit(satellite)
  return { name, catalogueNumber, kind, isBright, fetchedAt, path }
}
