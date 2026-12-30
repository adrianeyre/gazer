import type { SatelliteTask } from '../data/satellites/messages.ts'
import { createSatelliteWork } from './satellite-work.ts'

const work = createSatelliteWork()

self.addEventListener('message', ({ data }: MessageEvent<SatelliteTask>) => {
  const answer = work(data)
  if (!answer) return
  // Handing over the numbers saves copying them.
  self.postMessage(answer, {
    transfer: answer.type === 'sighted' ? [answer.sightings.buffer] : [],
  })
})
