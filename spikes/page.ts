import { createAircraftSource } from '../src/data/aircraft/aircraft-source.ts'
import { avioAdsb } from '../src/data/aircraft/avioadsb.ts'
import { toGridSquare } from '../src/data/aircraft/grid-square.ts'
import { createBrowserStore } from '../src/data/store.ts'
import { GREENWICH, type Answer, type Task } from './messages.ts'

const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
// oxlint-disable-next-line unicorn/require-post-message-target-origin -- a worker has no origin to give
const ask = (task: Task) => worker.postMessage(task)

const { getAircraft } = createAircraftSource(avioAdsb, createBrowserStore())

ask('track-iss')

worker.addEventListener('message', ({ data }: MessageEvent<Answer>) => {
  if ('error' in data) {
    show(data.task === 'measure' ? 'benchmark' : 'iss', data.error)
  } else if (data.task === 'measure') {
    show('benchmark', `${navigator.userAgent}\n\n${data.table}`)
  } else {
    const { time, fetchedAt, position } = data
    show(
      'iss',
      [
        `Time       ${time.toISOString()}`,
        `Azimuth    ${position?.azimuth.toFixed(1) ?? 'unknown'}°`,
        `Elevation  ${position?.elevation.toFixed(1) ?? 'unknown'}°${position && position.elevation > 0 ? ' (Overhead)' : ''}`,
        `Distance   ${position?.distanceKm.toFixed(0) ?? 'unknown'} km`,
        `Data from  ${new Date(fetchedAt).toISOString()}`,
      ].join('\n'),
    )
  }
})

find('measure').addEventListener('click', () => {
  show('benchmark', 'Measuring')
  ask('measure')
})

find('ask-aircraft').addEventListener('click', () => {
  show('aircraft', 'Asking')
  showAircraft().catch((error: unknown) => show('aircraft', String(error)))
})

async function showAircraft() {
  const result = await getAircraft(toGridSquare(GREENWICH), 'sky')
  if (result.status === 'unavailable') {
    const { source, retryAt, lastError } = result
    const reason = lastError ?? 'asked a moment ago'
    show('aircraft', `${source}: ${reason}. Try again after ${new Date(retryAt).toISOString()}`)
    return
  }
  const { source, fetchedAt, aircraft, quotaRemaining } = result
  const lines = aircraft
    .slice(0, 10)
    .map(
      ({ callsign, typeCode, latitude, longitude }) =>
        `${(callsign ?? '?').padEnd(9)} ${(typeCode ?? '?').padEnd(5)} ${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
    )
  show(
    'aircraft',
    [
      `${aircraft.length} from ${source} at ${new Date(fetchedAt).toISOString()}`,
      `${quotaRemaining ?? 'Unknown'} requests left today`,
      ...lines,
    ].join('\n'),
  )
}

function find(id: string): HTMLElement {
  const element = document.getElementById(id)
  if (!element) throw new Error(`The page has no #${id}`)
  return element
}

function show(id: string, text: string) {
  find(id).textContent = text
}
