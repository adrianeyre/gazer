import { useEffect } from 'react'
import {
  GOOGLE_PRIVACY,
  playerUrl,
  YOUTUBE_TERMS,
  type StreamName,
} from '../../data/cameras/addresses.ts'
import POSTER from '../../data/cameras/iss-poster.webp'
import { useAppearanceStore } from '../../store/appearance-store.ts'
import { useCameraStore } from '../../store/camera-store.ts'
import { OutsideLink } from '../about/OutsideLink.tsx'
import { Button } from '../Button.tsx'
import { PlayIcon } from '../icons.tsx'
import { Segments } from '../Segments.tsx'
import { useMedia } from '../useMedia.ts'
import { useCameraWords } from './useCameraWords.ts'

/** YouTube's player may not be under 200 by 200 pixels. This leaves room for the window around it. */
const NO_ROOM = '(width < 220px) or (height < 280px)'

/**
 * NASA's video from the ISS. YouTube is asked for nothing until someone presses play, every time
 * (ADR-0010), so this is the only place that may load its player. Nothing may be drawn over that.
 */
export function IssVideo({ picture, onPlay }: { picture: string; onPlay: () => void }) {
  const { stream, isPlaying, play, choose, stop } = useCameraStore()
  const isRed = useAppearanceStore((state) => state.isRed)
  const hasNoRoom = useMedia(NO_ROOM)
  const words = useCameraWords()
  const streams: readonly (readonly [StreamName, string])[] = [
    ['inside', words.streams.inside],
    ['forward', words.streams.forward],
  ]

  useEffect(() => {
    if (hasNoRoom) stop()
  }, [hasNoRoom, stop])

  return (
    <>
      {isPlaying && !hasNoRoom ? (
        <div className={`aspect-video ${picture}`}>
          <iframe
            // A new player for each stream, so that there is never more than one.
            key={stream}
            title={words.player}
            src={playerUrl(stream)}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            // It cannot take the page anywhere else. Its links open in a new tab.
            // The first two together are only unsafe for a page of Gazer's own, and this one is YouTube's.
            // oxlint-disable-next-line react/iframe-missing-sandbox
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            // YouTube plays only for sites that say who they are. This says no more than that.
            referrerPolicy="strict-origin"
            className="block size-full"
          />
        </div>
      ) : (
        <div className={`red-picture aspect-[21/9] ${picture}`}>
          <img src={POSTER} alt={words.poster} className="block size-full object-cover" />
        </div>
      )}
      {!isPlaying && !hasNoRoom && (
        <>
          <p>
            {words.beforePlaying}{' '}
            <OutsideLink href={YOUTUBE_TERMS}>{words.youTubeTerms}</OutsideLink>
            {' · '}
            <OutsideLink href={GOOGLE_PRIVACY}>{words.googlePrivacy}</OutsideLink>
          </p>
          {isRed && <p className="font-semibold text-problem">{words.tooBright}</p>}
          <Button
            onClick={() => {
              // This button is about to go, and the focus with it.
              onPlay()
              play()
            }}
          >
            <PlayIcon />
            {words.play}
          </Button>
        </>
      )}
      {hasNoRoom ? (
        <p>{words.noRoom}</p>
      ) : (
        <Segments
          label={words.streams.label}
          options={streams}
          chosen={stream}
          onChoose={choose}
          className="self-start"
        />
      )}
      <section aria-label={words.whatYouSee} className="text-muted">
        <h3 className="font-semibold">{words.whatYouSee}</h3>
        <ul className="mt-1 flex list-disc flex-col gap-1 pl-5">
          {words.explain.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
    </>
  )
}
