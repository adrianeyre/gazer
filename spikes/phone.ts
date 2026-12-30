import { followPhone, type PhoneReading } from '../src/data/phone-sensor.ts'
import { createPhoneTracker, toView } from '../src/scene/phone-direction.ts'

const RECORD_FOR_MS = 2000

interface Recording {
  pose: string
  screenAngle: number
  readings: PhoneReading[]
}

const recordings: Recording[] = []
let current: Recording | null = null
let last: PhoneReading | null = null

const startButton = button('start')
const recordButton = button('record')
const copyButton = button('copy')

startButton.addEventListener('click', () => {
  startButton.disabled = true
  const track = createPhoneTracker()
  followPhone({
    onReading: (reading) => {
      last = reading
      current?.readings.push(reading)
      recordButton.disabled = current !== null
      const { direction, roll } = toView(
        track(reading).attitude,
        window.screen.orientation.angle,
        0,
      )
      show('now', [
        `alpha ${reading.alpha.toFixed(1)}, beta ${reading.beta.toFixed(1)}, gamma ${reading.gamma.toFixed(1)}`,
        reading.compass
          ? `compass ${reading.compass.heading.toFixed(1)}, accuracy ${reading.compass.accuracy}`
          : 'no separate compass',
        `Looking ${direction.azimuth.toFixed(0)} from magnetic north, ${direction.elevation.toFixed(0)} up, leaning ${roll.toFixed(0)}`,
      ])
    },
    onProblem: (problem) => {
      startButton.disabled = false
      show('now', [`Could not start: ${problem}`])
    },
  })
})

recordButton.addEventListener('click', () => {
  const recording: Recording = {
    pose: input('pose').value,
    screenAngle: window.screen.orientation.angle,
    // A phone held still may send nothing more.
    readings: last ? [last] : [],
  }
  current = recording
  setTimeout(() => {
    current = null
    recordings.push(recording)
    copyButton.disabled = false
    showRecordings()
  }, RECORD_FOR_MS)
})

copyButton.addEventListener('click', () => {
  navigator.clipboard.writeText(asText()).then(
    () => {
      copyButton.textContent = 'Copied'
    },
    () => {
      copyButton.textContent = 'Could not copy. Select the text below instead'
    },
  )
})

function showRecordings() {
  copyButton.textContent = 'Copy'
  show('recording', [asText()])
}

const asText = () => JSON.stringify({ browser: navigator.userAgent, recordings })

function show(id: string, lines: readonly string[]) {
  const element = document.getElementById(id)
  if (element) element.textContent = lines.join('\n')
}

function button(id: string): HTMLButtonElement {
  const element = document.getElementById(id)
  if (element instanceof HTMLButtonElement) return element
  throw new Error(`The page has no button #${id}`)
}

function input(id: string): HTMLInputElement {
  const element = document.getElementById(id)
  if (element instanceof HTMLInputElement) return element
  throw new Error(`The page has no input #${id}`)
}
