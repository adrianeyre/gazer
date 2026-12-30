import type { VisiblePass } from '../../data/satellites/visible-passes.ts'

/** A pass of the ISS that is highest at 18:45:10 in Greenwich, on a clear evening in winter. */
export const makePass = (changes: Partial<VisiblePass> = {}): VisiblePass => ({
  catalogueNumber: 25_544,
  start: { time: Date.parse('2026-12-29T18:41:44Z'), azimuth: 312, elevation: 0 },
  peak: { time: Date.parse('2026-12-29T18:45:10Z'), azimuth: 224, elevation: 61.6 },
  end: { time: Date.parse('2026-12-29T18:47:40Z'), azimuth: 131, elevation: 0 },
  endsInShadow: false,
  ...changes,
})

/** The same pass, but starting at another time. */
export function makePassAt(start: string): VisiblePass {
  const pass = makePass()
  const later = Date.parse(start) - pass.start.time
  const move = (moment: VisiblePass['start']) => ({ ...moment, time: moment.time + later })
  return makePass({ start: move(pass.start), peak: move(pass.peak), end: move(pass.end) })
}
