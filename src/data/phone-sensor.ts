/** How a phone is held, in the angles of the W3C's Device Orientation specification, in degrees. */
export interface PhoneReading {
  /** Anticlockwise from magnetic north, or from an arbitrary direction if there is a `compass`. */
  alpha: number
  beta: number
  gamma: number
  /** On iPhones only, which keep their compass apart from `alpha`. */
  compass: Compass | null
  /** In milliseconds, from any starting point. */
  time: number
}

export interface Compass {
  /** From magnetic north. `northFromCompass` explains of what. */
  heading: number
  /** How far out the heading may be, in degrees. Less than 0 means that there is no heading. */
  accuracy: number
}

export type PhoneProblem = 'refused' | 'unavailable'

/** A phone sends its first reading much sooner than this. */
export const NO_SENSOR_AFTER_MS = 3000

interface Listener {
  onReading: (reading: PhoneReading) => void
  /** Nothing more is reported after this. */
  onProblem: (problem: PhoneProblem) => void
}

interface SensorEvent extends Event {
  absolute?: boolean
  alpha: number | null
  beta: number | null
  gamma: number | null
  webkitCompassHeading?: number | null
  webkitCompassAccuracy?: number | null
}

/** An iPhone. TypeScript does not know about this yet. */
interface AsksPermission {
  requestPermission: (absolute: boolean) => Promise<PermissionState>
}

/** Android browsers send the first of these, and iPhones only the second. */
const EVENTS = ['deviceorientationabsolute', 'deviceorientation']

/**
 * Reports how the phone is held, many times a second, until the function it returns is called. Call it
 * straight from a tap, because an iPhone will not ask for permission otherwise.
 */
export function followPhone({ onReading, onProblem }: Listener): () => void {
  let isStopped = false
  let timer: ReturnType<typeof setTimeout> | undefined

  function listen(event: Event) {
    // Both events are of this kind.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const reading = toReading(event as SensorEvent)
    if (!reading) return
    clearTimeout(timer)
    onReading(reading)
  }

  function stop() {
    isStopped = true
    clearTimeout(timer)
    for (const name of EVENTS) window.removeEventListener(name, listen)
  }

  function fail(problem: PhoneProblem) {
    if (isStopped) return
    stop()
    onProblem(problem)
  }

  function start() {
    if (isStopped) return
    for (const name of EVENTS) window.addEventListener(name, listen)
    // A computer, or a browser that blocks its sensors, says nothing at all.
    timer = setTimeout(() => fail('unavailable'), NO_SENSOR_AFTER_MS)
  }

  // Browsers leave this out of pages that are not secure.
  const sensor: object | undefined = globalThis.DeviceOrientationEvent
  if (!sensor) {
    fail('unavailable')
  } else if (asksPermission(sensor)) {
    sensor
      .requestPermission(true)
      .then((answer) => (answer === 'granted' ? start() : fail('refused')))
      .catch(() => fail('refused'))
  } else {
    start()
  }
  return stop
}

const asksPermission = (sensor: object): sensor is AsksPermission => 'requestPermission' in sensor

/** Null if the event does not say which way the phone faces. */
function toReading(event: SensorEvent): PhoneReading | null {
  const { alpha, beta, gamma, webkitCompassHeading: heading } = event
  if (alpha === null || beta === null || gamma === null) return null
  const angles = { alpha, beta, gamma, time: performance.now() }
  if (typeof heading === 'number') {
    return { ...angles, compass: { heading, accuracy: event.webkitCompassAccuracy ?? -1 } }
  }
  // Otherwise `alpha` is measured from wherever the phone faced at first.
  const isFromNorth = event.type === 'deviceorientationabsolute' || event.absolute === true
  return isFromNorth ? { ...angles, compass: null } : null
}
