import recorded from '../src/data/aircraft/avioadsb.fixture.json'
import stations from '../src/data/satellites/stations.fixture.csv?raw'

/**
 * A busy sky that is the same every time, made from recorded data. A few recorded planes and orbits
 * are copied and spread out, because a whole recording would be out of date within days.
 */
export const PLANE_COUNT = 300
/** About as many as the full catalogue has. */
export const SATELLITE_COUNT = 17_000

export const PLACE = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0.05 }

const KM_PER_DEGREE = 111.2
/** How far away the furthest plane starts. They all keep within the Sky View's range for a while. */
const SPREAD_KM = 90
const KM_PER_KNOT_HOUR = 1.852
/** Each goes this long one way and then starts again, so that a long run never empties the sky. */
const LEG_MS = 4 * 60_000
/** This angle between one and the next spreads any number of things evenly. */
const GOLDEN_ANGLE = 137.508

const GROUPS: Record<string, { name: string; count: number; firstNumber: number }> = {
  visual: { name: 'BRIGHT', count: 156, firstNumber: 900_000 },
  active: { name: 'STARLINK', count: SATELLITE_COUNT, firstNumber: 1_000_000 },
}

function makePlanes(now: number): string {
  const ac = Array.from({ length: PLANE_COUNT }, (_, index) => {
    const plane = recorded.ac[index % recorded.ac.length]
    const angle = (index * GOLDEN_ANGLE * Math.PI) / 180
    const track = (index * 47) % 360
    const speed = 250 + ((index * 13) % 250)
    const flownKm = (speed * KM_PER_KNOT_HOUR * ((now + index * 1000) % LEG_MS)) / 3_600_000
    const outKm = SPREAD_KM * Math.sqrt((index + 0.5) / PLANE_COUNT)
    const northKm = outKm * Math.cos(angle) + flownKm * Math.cos((track * Math.PI) / 180)
    const eastKm = outKm * Math.sin(angle) + flownKm * Math.sin((track * Math.PI) / 180)
    return {
      ...plane,
      hex: (0xa00000 + index).toString(16),
      flight: `TEST${index}`,
      lat: PLACE.latitude + northKm / KM_PER_DEGREE,
      lon: eastKm / (KM_PER_DEGREE * Math.cos((PLACE.latitude * Math.PI) / 180)),
      alt_baro: 20_000 + ((index * 700) % 20_000),
      gs: speed,
      track,
      seen_pos: 0,
    }
  })
  return JSON.stringify({ ...recorded, now, ac, total: ac.length })
}

function makeSatellites(group: string, now: number): string {
  const [header = '', ...rows] = stations.trimEnd().split(/\r?\n/)
  const columns = header.split(',')
  const set = (values: string[], name: string, value: string) => {
    values[columns.indexOf(name)] = value
  }
  const epoch = new Date(now - 6 * 60 * 60_000).toISOString().replace('Z', '')
  const made = GROUPS[group]
  const count = made?.count ?? rows.length
  const all = Array.from({ length: count }, (_, index) => {
    const values = (rows[index % rows.length] ?? '').split(',')
    set(values, 'EPOCH', epoch)
    if (made) {
      set(values, 'OBJECT_NAME', `${made.name}-${index}`)
      set(values, 'NORAD_CAT_ID', String(made.firstNumber + index))
      set(values, 'RA_OF_ASC_NODE', ((index * GOLDEN_ANGLE) % 360).toFixed(4))
      set(values, 'MEAN_ANOMALY', ((index * 7.3) % 360).toFixed(4))
      set(values, 'INCLINATION', (45 + ((index * 3) % 50)).toFixed(4))
      // From about 400 to 1,000 km up.
      set(values, 'MEAN_MOTION', (13.7 + ((index * 0.0173) % 1.8)).toFixed(8))
    }
    return values.join(',')
  })
  return `${[header, ...all].join('\n')}\n`
}

/** Answers for the outside services, so that measuring never asks them for anything. */
export function answer(url: URL, now: number): Response {
  if (url.hostname === 'avioadsb.org') return new Response(makePlanes(now))
  if (url.hostname === 'celestrak.org') {
    return new Response(makeSatellites(url.searchParams.get('GROUP') ?? '', now))
  }
  return new Response('', { status: 404 })
}
