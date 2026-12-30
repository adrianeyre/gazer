import { expect, test } from 'vitest'
import { makeCalendar, nameCalendarFile } from './pass-calendar.ts'
import { makePass, makePassAt } from './pass.fixture.ts'

const NOW = Date.parse('2026-12-29T12:00:00Z')
const make = (name = 'ISS', pass = makePass(), timeZone = 'Europe/London') =>
  makeCalendar(name, pass, timeZone, NOW)

/** Joins the lines that were folded, as a calendar does, and reads each into its name and value. */
const read = (file: string) =>
  new Map(
    file
      .replaceAll('\r\n ', '')
      .trimEnd()
      .split('\r\n')
      .map((line): [string, string] => {
        const at = line.indexOf(':')
        return [line.slice(0, at), line.slice(at + 1)]
      }),
  )

test('has the name, start, end, peak and directions', () => {
  const event = read(make())
  expect(event.get('SUMMARY')).toBe('ISS should be visible')
  // To the nearest minute, in UTC.
  expect(event.get('DTSTART')).toBe('20261229T184200Z')
  expect(event.get('DTEND')).toBe('20261229T184800Z')
  expect(event.get('DESCRIPTION')).toBe(
    'ISS should be visible from 18:42 to 18:48 GMT\\, if the sky is clear.\\nHighest at 18:45\\, 62° up in the south-west.\\nGoes from north-west to south-east.',
  )
})

test('has what every calendar insists on, in lines that end and fold as they should', () => {
  const file = make('A SATELLITE WITH A LONG NAME, SO THAT IT NEEDS MORE THAN ONE LINE °°°°°°')
  expect(file.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:')).toBe(true)
  expect(file.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n')).toBe(true)
  expect(file.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
  for (const line of file.split('\r\n')) {
    expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  }
  const event = read(file)
  expect(event.get('UID')).toBe('25544-20261229T184200Z@gazer.adrianeyre.co.uk')
  expect(event.get('DTSTAMP')).toBe('20261229T120000Z')
  expect(event.get('SUMMARY')).toBe(
    'A SATELLITE WITH A LONG NAME\\, SO THAT IT NEEDS MORE THAN ONE LINE °°°°°° should be visible',
  )
})

test('is the same moment in every time zone, with the words in that of the place', () => {
  const event = read(make('ISS', makePass(), 'Asia/Tokyo'))
  expect(event.get('DTSTART')).toBe('20261229T184200Z')
  expect(event.get('DESCRIPTION')).toContain('from 03:42 to 03:48 GMT+9')
})

test('in summer time, and on the night when the clocks go back', () => {
  const summer = read(make('ISS', makePassAt('2026-07-01T22:00:00Z')))
  expect(summer.get('DTSTART')).toBe('20260701T220000Z')
  expect(summer.get('DESCRIPTION')).toContain('from 23:00 to 23:06 BST')
  const change = read(make('ISS', makePassAt('2026-10-25T01:30:00Z')))
  expect(change.get('DTSTART')).toBe('20261025T013000Z')
  expect(change.get('DESCRIPTION')).toContain('from 01:30 to 01:36 GMT')
})

test('says nothing exact enough to find the Observer by', () => {
  const file = make()
  expect(file).not.toMatch(/LOCATION|GEO|LATITUDE|LONGITUDE/i)
  // Seconds, or parts of a degree, would narrow it down.
  for (const [, seconds] of file.matchAll(/T\d{4}(\d\d)Z/g)) expect(seconds).toBe('00')
  expect(file).not.toMatch(/\d\.\d+°/)
  expect(file).not.toContain('61.6')
})

test('the file is named after the satellite and the date there', () => {
  expect(nameCalendarFile('ISS', makePass(), 'Europe/London')).toBe('iss-2026-12-29.ics')
  expect(nameCalendarFile('SL-16 R/B', makePass(), 'Asia/Tokyo')).toBe('sl-16-r-b-2026-12-30.ics')
  expect(nameCalendarFile('天宫', makePass(), 'Europe/London')).toBe('satellite-2026-12-29.ics')
})
