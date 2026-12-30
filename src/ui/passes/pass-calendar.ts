import type { VisiblePass } from '../../data/satellites/visible-passes.ts'
import { describePath, describePeak, describeTimes, roundTimes } from './describe-pass.ts'
import { text } from '../../text/text.ts'

/**
 * Makes a calendar file with one Visible Pass, as RFC 5545 describes. Its times are in UTC, which
 * every calendar turns into its own time zone. The words give them in the time zone of the Observer's
 * place. It never says where that place is.
 */
export function makeCalendar(
  name: string,
  pass: VisiblePass,
  timeZone: string,
  now: number,
): string {
  const { start, end } = roundTimes(pass)
  const description = [
    text.passes.calendarNote(name, describeTimes(pass, timeZone)),
    `${describePeak(pass, timeZone)}.`,
    `${describePath(pass)}.`,
  ].join('\n')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Gazer//Visible Passes//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${pass.catalogueNumber}-${toUtcText(start)}@gazer.adrianeyre.co.uk`,
    `DTSTAMP:${toUtcText(new Date(now))}`,
    `DTSTART:${toUtcText(start)}`,
    `DTEND:${toUtcText(end)}`,
    `SUMMARY:${escapeText(text.passes.calendarTitle(name))}`,
    `DESCRIPTION:${escapeText(description)}`,
    // It is something to look at, and does not make anyone busy.
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return lines.map((line) => `${fold(line)}\r\n`).join('')
}

/** Such as "iss-2026-12-30.ics", with the date in the Observer's time zone. */
export function nameCalendarFile(name: string, pass: VisiblePass, timeZone: string): string {
  const { start } = roundTimes(pass)
  const words = name
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '')
  // Sweden writes dates as the file name needs them.
  return `${words || 'satellite'}-${start.toLocaleDateString('sv-SE', { timeZone })}.ics`
}

/** Such as "20261230T054200Z". */
const toUtcText = (time: Date) => time.toISOString().replaceAll(/[-:]|\.\d+/g, '')

const escapeText = (words: string) =>
  words.replaceAll(/[\\;,]/g, (character) => `\\${character}`).replaceAll('\n', '\\n')

const MOST_BYTES = 75

/** No line may be longer than 75 bytes, so the rest goes on lines that start with a space. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  let folded = ''
  let bytes = 0
  for (const character of line) {
    const size = encoder.encode(character).length
    if (bytes + size > MOST_BYTES) {
      folded += '\r\n '
      bytes = 1
    }
    folded += character
    bytes += size
  }
  return folded
}
