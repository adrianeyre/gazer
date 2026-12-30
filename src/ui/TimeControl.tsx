import { useId, useState, type ReactNode } from 'react'
import { EARLIEST_TIME, LATEST_TIME } from '../astro/clock.ts'
import { fromWallTime, toWallTime, type WallTime } from '../data/time-zone.ts'
import { useClockStore } from '../store/clock-store.ts'
import { useSettingsStore } from '../store/settings-store.ts'
import { formatClock, formatDate, formatHours, nameTimeZone } from './format-time.ts'
import { ClockIcon, FasterIcon, PauseIcon, PlayIcon, SlowerIcon } from './icons.tsx'
import { WINDOW } from './readable.ts'
import { HudButton } from './HudButton.tsx'
import { HudDisclosure } from './HudDisclosure.tsx'
import { useTimeZone } from './useTimeZone.ts'
import { text } from '../text/text.ts'

/** From fastest backwards to fastest forwards, where 1 is normal. */
const SPEEDS = [-86_400, -3600, -600, -60, -1, 1, 60, 600, 3600, 86_400]

const MINUTE_MS = 60_000

/** The date, the time and whether the clock is Live. Pressing it opens the controls for time. */
export function TimeControl() {
  const time = useClockStore((state) => state.time)
  const clock = useClockStore((state) => state.clock)
  const returnToLive = useClockStore((state) => state.returnToLive)
  const isKidMode = useSettingsStore((state) => state.kidMode)
  const timeZone = useTimeZone()
  const isLive = clock.mode === 'live'
  const speed = isLive ? 1 : clock.speed
  const limit = describeLimit(time)
  /** What "Play" goes back to. */
  const [lastSpeed, setLastSpeed] = useState(1)
  if (speed !== 0 && speed !== lastSpeed) setLastSpeed(speed)

  const state = isLive ? text.time.live : describeSpeed(speed)
  return (
    <div className="flex max-w-full flex-col items-center gap-2 sm:items-start xl:items-center">
      <output className={limit ? `${NOTE} max-w-sm` : 'sr-only'}>{limit}</output>
      <div className="flex flex-col items-center gap-2 sm:items-start xl:flex-row">
        <HudDisclosure
          className="min-h-11 text-sm tabular-nums sm:text-base kid:text-base cramped:text-xs"
          label={
            <>
              <span className="sr-only">{text.time.change}</span>
              {isLive ? (
                <span aria-hidden className="size-2 shrink-0 rounded-full bg-accent" />
              ) : speed === 0 ? (
                <PauseIcon />
              ) : (
                <ClockIcon />
              )}
              <span>
                <span className="font-semibold">
                  {isLive ? text.time.live : text.time.scrubbed}
                </span>{' '}
                {formatDate(time, timeZone)},{' '}
                {isKidMode ? formatHours(time, timeZone) : formatClock(time, timeZone)}
              </span>
            </>
          }
        >
          {(id) => (
            <TimePanel id={id} time={time} speed={speed} lastSpeed={lastSpeed} state={state} />
          )}
        </HudDisclosure>
        {!isLive && (
          <HudButton className="min-h-11" onClick={returnToLive}>
            {text.time.back}
          </HudButton>
        )}
      </div>
      {/* Its words change only with the state, so that a screen reader does not read every second. */}
      <output className="sr-only">{state}</output>
    </div>
  )
}

const NOTE = `pointer-events-auto rounded-2xl px-4 py-2 text-sm ${WINDOW}`
const FIELD =
  'min-h-11 rounded-lg border border-ink/40 bg-ink/5 px-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink'

interface PanelProps {
  id: string
  time: Date
  /** 0 is paused. */
  speed: number
  lastSpeed: number
  state: string
}

function TimePanel({ id, time, speed, lastSpeed, state }: PanelProps) {
  const fieldId = useId()
  const { run, pause, jump } = useClockStore()
  const timeZone = useTimeZone()
  const isPaused = speed === 0
  const place = SPEEDS.indexOf(isPaused ? lastSpeed : speed)
  const slower = SPEEDS[place - 1]
  const faster = SPEEDS[place + 1]

  // A day is 23 or 25 hours long when the clocks change.
  const today = { ...toWallTime(time.getTime(), timeZone), hour: 0, minute: 0, second: 0 }
  const midnight = fromWallTime(today, timeZone)
  const nextMidnight = fromWallTime({ ...today, day: today.day + 1 }, timeZone)
  const lastMinute = (nextMidnight - midnight) / MINUTE_MS - 1
  const minute = Math.floor((time.getTime() - midnight) / MINUTE_MS)

  return (
    <section
      id={id}
      aria-label={text.time.controls}
      className={`pointer-events-auto absolute bottom-full left-1/2 mb-3 flex max-h-[48dvh] w-[min(24rem,100vw-2rem)] -translate-x-1/2 flex-col gap-3 overflow-y-auto rounded-2xl p-4 text-sm sm:left-0 sm:max-h-[calc(100dvh-9rem)] sm:w-80 sm:translate-x-0 cramped:p-2 ${WINDOW}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 cramped:gap-1">
        <SpeedButton name={text.time.slower} speed={slower} run={run}>
          <SlowerIcon />
        </SpeedButton>
        <HudButton
          className="min-h-11 min-w-24 font-semibold cramped:min-w-0"
          onClick={() => (isPaused ? run(lastSpeed) : pause())}
        >
          {isPaused ? <PlayIcon /> : <PauseIcon />}
          {isPaused ? text.time.play : text.time.pause}
        </HudButton>
        <SpeedButton name={text.time.faster} speed={faster} run={run}>
          <FasterIcon />
        </SpeedButton>
      </div>
      <p className="text-center">{state}</p>
      <label htmlFor={`${fieldId}-time`} className="flex flex-col gap-1">
        <span className="font-semibold">{text.time.timeOfDay}</span>
        <input
          id={`${fieldId}-time`}
          type="range"
          min={0}
          max={lastMinute}
          value={minute}
          aria-valuetext={formatClock(time, timeZone)}
          onChange={(event) => jump(new Date(midnight + Number(event.target.value) * MINUTE_MS))}
          className="h-11 w-full accent-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        />
      </label>
      <DateField id={`${fieldId}-date`} time={time} timeZone={timeZone} onChoose={jump} />
      <p className="text-muted">
        {timeZone ? text.time.zone(nameTimeZone(time, timeZone)) : text.time.deviceZone}
      </p>
    </section>
  )
}

interface SpeedButtonProps {
  name: string
  /** What it changes to, or nothing at the end of the list. */
  speed: number | undefined
  run: (speed: number) => void
  children: ReactNode
}

function SpeedButton({ name, speed, run, children }: SpeedButtonProps) {
  return (
    <HudButton
      className="min-h-11 min-w-14 aria-disabled:opacity-50 cramped:min-w-0"
      // Unlike `disabled`, this keeps the focus on a button that was just pressed.
      aria-disabled={speed === undefined}
      onClick={() => speed !== undefined && run(speed)}
    >
      <span className="sr-only">{name}</span>
      <span aria-hidden>{children}</span>
    </HudButton>
  )
}

interface DateFieldProps {
  id: string
  time: Date
  timeZone: string | undefined
  onChoose: (time: Date) => void
}

/** Changes the date and keeps the time of day. */
function DateField({ id, time, timeZone, onChoose }: DateFieldProps) {
  const wall = toWallTime(time.getTime(), timeZone)
  const shown = toDateText(wall)
  /** What is being typed. A year passes through 0002 and 0020 on its way to 2026. */
  const [draft, setDraft] = useState<string | null>(null)

  function choose(typed: string) {
    const [year = NaN, month = NaN, day = NaN] = typed.split('-').map(Number)
    const chosen = new Date(fromWallTime({ ...wall, year, month, day }, timeZone))
    if (!Number.isNaN(chosen.getTime())) onChoose(chosen)
  }

  return (
    <label htmlFor={id} className="date-field flex flex-col gap-1">
      <span className="font-semibold">{text.time.date}</span>
      <input
        id={id}
        type="date"
        min="1900-01-01"
        max="2100-12-31"
        value={draft ?? shown}
        onChange={(event) => {
          const { value, validity } = event.target
          const isWhole = value !== '' && validity.valid
          if (isWhole) choose(value)
          setDraft(isWhole ? null : value)
        }}
        onBlur={() => {
          // A date that is out of range goes to the limit, which then says why.
          if (draft) choose(draft)
          setDraft(null)
        }}
        className={FIELD}
      />
    </label>
  )
}

const toDateText = ({ year, month, day }: WallTime) =>
  [
    String(year).padStart(4, '0'),
    String(month).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ].join('-')

function describeSpeed(speed: number): string {
  if (speed === 0) return text.time.paused
  const name = text.time.speeds[Math.abs(speed)] ?? text.time.otherSpeed(Math.abs(speed))
  return speed < 0 ? text.time.backwards(name) : name
}

function describeLimit(time: Date): string {
  if (time.getTime() === LATEST_TIME) {
    return text.time.tooLate
  }
  if (time.getTime() === EARLIEST_TIME) {
    return text.time.tooEarly
  }
  return ''
}
