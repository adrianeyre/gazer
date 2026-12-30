import {
  BulkPropagator,
  createSingleThreadRuntime,
  EcfPositionCalculator,
  EciBaseCalculator,
  GeodeticPositionCalculator,
  GmstCalculator,
  LookAnglesCalculator,
  ShadowFractionCalculator,
  SunPositionCalculator,
  type SatRec,
} from 'satellite.js'
import { toRadians } from '../src/astro/angles.ts'
import type { Place } from '../src/astro/place.ts'
import {
  findInSky,
  readSatellites,
  sightSatellites,
  SLICE_SIZE,
  type Satellite,
} from '../src/data/satellites/satellite.ts'

const SIZES = [200, SLICE_SIZE, 17_000]
const WARM_UP_MS = 500
const MEASURE_MS = 3000

/** Some browsers round their clock to a whole millisecond, so time several updates together. */
const SMALLEST_SAMPLE_MS = 20

type Update = (time: Date) => void

/** Times each way of updating every satellite's position, and returns a Markdown table. */
export async function measure(csv: string, place: Place): Promise<string> {
  const readStart = performance.now()
  const catalogue = readSatellites(csv)
  const readMs = performance.now() - readStart

  const rows = [
    '| Satellites | Method | Mean ms | 95th percentile ms |',
    '| --- | --- | --- | --- |',
  ]
  for (const size of SIZES) {
    const satellites = spread(catalogue, size)
    const orbits = satellites.map(({ orbit }) => orbit)
    const methods: [string, { update: Update; dispose: () => void }][] = [
      ['JavaScript, direction only', { update: inJavaScript(satellites, place), dispose() {} }],
      [
        'As the site does it, with everything',
        { update: asTheSite(satellites, place), dispose() {} },
      ],
      // oxlint-disable-next-line no-await-in-loop -- measure one thing at a time
      ['WebAssembly, direction only', await inWebAssembly(orbits, place)],
      // oxlint-disable-next-line no-await-in-loop
      ['WebAssembly, with height, speed and sunlight', await inWebAssemblyWithAll(orbits, place)],
    ]
    for (const [name, { update, dispose }] of methods) {
      const { mean, high } = timeUpdates(update)
      dispose()
      rows.push(`| ${satellites.length} | ${name} | ${mean.toFixed(2)} | ${high.toFixed(2)} |`)
    }
  }
  return [`Read ${catalogue.length} satellites in ${readMs.toFixed(0)} ms`, '', ...rows].join('\n')
}

/** Picks from the whole catalogue, because high orbits take longer to work out than low ones. */
export function spread<T>(all: T[], count: number): T[] {
  if (all.length <= count) return all
  return Array.from({ length: count }, (_, index) => all[Math.floor((index * all.length) / count)]!)
}

function inJavaScript(satellites: Satellite[], place: Place): Update {
  const output = new Float32Array(satellites.length * 3)
  return (time) => {
    for (const [index, satellite] of satellites.entries()) {
      const position = findInSky(satellite, place, time)
      output[index * 3] = position?.azimuth ?? NaN
      output[index * 3 + 1] = position?.elevation ?? NaN
      output[index * 3 + 2] = position?.distanceKm ?? NaN
    }
  }
}

function asTheSite(satellites: Satellite[], place: Place): Update {
  const fetchedAt = Date.now()
  const listed = satellites.map((satellite) => ({ fetchedAt, ...satellite }))
  // The worker hands over the result without a copy.
  return (time) => void sightSatellites(listed, place, time)
}

async function inWebAssembly(orbits: SatRec[], place: Place) {
  const runtime = await createSingleThreadRuntime()
  const propagator = new BulkPropagator({
    runtime,
    calculators: [
      new EciBaseCalculator(),
      new GmstCalculator(),
      new EcfPositionCalculator(),
      new LookAnglesCalculator(),
    ],
    satRecsCount: orbits.length,
    datesCount: 1,
  })
  propagator.setSatRecs(orbits)
  const lookAngles = { observer: inRadians(place) }
  return {
    update(time: Date) {
      propagator.setDates([time])
      propagator.run({ lookAngles })
      // Copy the result, as a real worker must before sending it.
      Float32Array.from(propagator.getRawOutput().lookAngles)
    },
    dispose() {
      propagator.dispose()
      runtime.dispose()
    },
  }
}

/** Everything issue #50 needs. */
async function inWebAssemblyWithAll(orbits: SatRec[], place: Place) {
  const runtime = await createSingleThreadRuntime()
  const propagator = new BulkPropagator({
    runtime,
    calculators: [
      new EciBaseCalculator(),
      new GmstCalculator(),
      new EcfPositionCalculator(),
      new LookAnglesCalculator(),
      new GeodeticPositionCalculator(),
      new SunPositionCalculator(),
      new ShadowFractionCalculator(),
    ],
    satRecsCount: orbits.length,
    datesCount: 1,
  })
  propagator.setSatRecs(orbits)
  const lookAngles = { observer: inRadians(place) }
  return {
    update(time: Date) {
      propagator.setDates([time])
      propagator.run({ lookAngles })
      const output = propagator.getRawOutput()
      Float32Array.from(output.lookAngles)
      Float32Array.from(output.geodeticPosition)
      Float32Array.from(output.eci.velocity)
      Float32Array.from(output.shadowFraction)
    },
    dispose() {
      propagator.dispose()
      runtime.dispose()
    },
  }
}

function inRadians({ latitude, longitude, heightKm }: Place) {
  return { latitude: toRadians(latitude), longitude: toRadians(longitude), height: heightKm }
}

function timeUpdates(update: Update): { mean: number; high: number } {
  const start = Date.now()
  let updates = 0
  const run = () => update(new Date(start + 1000 * updates++))

  const warmUpEnd = performance.now() + WARM_UP_MS
  while (performance.now() < warmUpEnd) run()

  const samples: number[] = []
  const end = performance.now() + MEASURE_MS
  while (performance.now() < end) {
    const sampleStart = performance.now()
    let count = 0
    let elapsed = 0
    while (elapsed < SMALLEST_SAMPLE_MS) {
      run()
      count += 1
      elapsed = performance.now() - sampleStart
    }
    samples.push(elapsed / count)
  }
  const sorted = samples.toSorted((a, b) => a - b)
  return {
    mean: samples.reduce((sum, sample) => sum + sample, 0) / samples.length,
    high: sorted[Math.floor(sorted.length * 0.95)] ?? NaN,
  }
}
