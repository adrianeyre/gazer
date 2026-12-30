/**
 * Where every Onboard Camera is, and nothing else. NASA can move a stream and NOAA a picture without
 * telling anyone, so `pnpm check-cameras` asks for each of them, and a workflow does so every day.
 * The Content Security Policy is made from this file too. It has no imports, so that both can read it.
 *
 * All of them were last checked by hand on 2026-12-29.
 */

/** YouTube's player that stores less, although not nothing. Only this may be put in a frame. */
export const YOUTUBE_PLAYER = 'https://www.youtube-nocookie.com'

/**
 * NASA's streams from the ISS, by their addresses on YouTube. NASA's general "live" address is not
 * used, because it can show a different broadcast.
 */
export const STREAMS = {
  /** Inside while the crew is on duty, and otherwise the Earth. */
  inside: '-7rurBIgjgw',
  /** Forward, from the outside of the Harmony module. */
  forward: '1NnJYU17ulc',
} as const
export type StreamName = keyof typeof STREAMS

/** The player, which starts at once, because it is only ever loaded once someone has pressed play. */
export const playerUrl = (stream: StreamName) =>
  `${YOUTUBE_PLAYER}/embed/${STREAMS[stream]}?autoplay=1&playsinline=1&rel=0`

export const watchUrl = (stream: StreamName) => `https://www.youtube.com/watch?v=${STREAMS[stream]}`

/** YouTube asks every site with its player to link to both. */
export const YOUTUBE_TERMS = 'https://www.youtube.com/t/terms'
export const GOOGLE_PRIVACY = 'https://policies.google.com/privacy'

/** Where NOAA STAR publishes its pictures. */
export const NOAA_PICTURES = 'https://cdn.star.nesdis.noaa.gov'

const GOES_FOLDERS = { 'goes-19': 'GOES19', 'goes-18': 'GOES18' } as const
export type GoesName = keyof typeof GOES_FOLDERS

/** How wide a picture is, in pixels. NOAA has one of 16 MB as well, which Gazer never asks for. */
export type PictureWidth = 678 | 1808

/**
 * A picture of the whole Earth in colour. NOAA keeps each for ten days, under the time of its scan.
 * Without a time, it is whichever is the latest, and nothing but the picture itself says when from.
 */
export function goesUrl(satellite: GoesName, width: PictureWidth, scannedAt?: number): string {
  const folder = GOES_FOLDERS[satellite]
  const size = `${width}x${width}.jpg`
  const file =
    scannedAt === undefined ? size : `${stamp(scannedAt)}_${folder}-ABI-FD-GEOCOLOR-${size}`
  return `${NOAA_PICTURES}/${folder}/ABI/FD/GEOCOLOR/${file}`
}

/** NOAA's own page about the pictures of a satellite. */
export const goesPage = (satellite: GoesName) =>
  `https://www.star.nesdis.noaa.gov/goes/fulldisk_band.php?sat=${GOES_FOLDERS[satellite].replace('GOES', 'G')}&band=GEOCOLOR&length=12`

const pad = (value: number, length: number) => String(value).padStart(length, '0')

/** The year, the day of the year, the hour and the minute, in UTC, such as 20263632040. */
function stamp(time: number): string {
  const date = new Date(time)
  const year = date.getUTCFullYear()
  const day = Math.floor((time - Date.UTC(year, 0, 1)) / 86_400_000) + 1
  return `${year}${pad(day, 3)}${pad(date.getUTCHours(), 2)}${pad(date.getUTCMinutes(), 2)}`
}
