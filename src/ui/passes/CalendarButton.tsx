import type { VisiblePass } from '../../data/satellites/visible-passes.ts'
import { HudButton } from '../HudButton.tsx'
import { describeWhen } from './describe-pass.ts'
import { makeCalendar, nameCalendarFile } from './pass-calendar.ts'
import { saveFile } from './save-file.ts'
import { text } from '../../text/text.ts'

interface Props {
  /** What the satellite is called. */
  name: string
  pass: VisiblePass
  timeZone: string
  now: number
}

/** Downloads a calendar file with one Visible Pass. */
export function CalendarButton({ name, pass, timeZone, now }: Props) {
  return (
    <HudButton
      className="min-h-11 text-sm"
      onClick={() =>
        saveFile(
          nameCalendarFile(name, pass, timeZone),
          'text/calendar;charset=utf-8',
          makeCalendar(name, pass, timeZone, Date.now()),
        )
      }
    >
      {text.passes.addToCalendar}
      <span className="sr-only">
        : {name}, {describeWhen(pass, now, timeZone)}
      </span>
    </HudButton>
  )
}
