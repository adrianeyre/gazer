import { useMemo, useState } from 'react'
import { HAS_PLANES } from '../../data/features.ts'
import { keyOf } from '../../scene/sky-object.ts'
import { useAircraftStore } from '../../store/aircraft-store.ts'
import { useCityStore } from '../../store/city-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useSatelliteStore } from '../../store/satellite-store.ts'
import { Dialog } from '../Dialog.tsx'
import { HudButton } from '../HudButton.tsx'
import { SearchIcon } from '../icons.tsx'
import { OptionDetail, SearchBox } from '../SearchBox.tsx'
import { findEverything } from './find-landmarks.ts'
import { listFindable } from './find-objects.ts'
import { showLandmark } from './show-landmark.ts'
import { showObject } from './show-object.ts'
import { text } from '../../text/text.ts'

const MOST_SHOWN = 20

/** Opens the search for a Sky Object or a Landmark. */
export function SearchControl() {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <HudButton
        isInBar
        aria-haspopup="dialog"
        aria-label={text.search.open}
        onClick={() => setIsOpen(true)}
      >
        <SearchIcon />
      </HudButton>
      {isOpen && <SearchDialog onClose={() => setIsOpen(false)} />}
    </>
  )
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('')
  const satellites = useSatelliteStore((state) => state.satellites)
  const tracks = useAircraftStore((state) => state.tracks)
  const isLive = useClockStore(({ clock }) => clock.mode === 'live')
  const all = useMemo(
    () => listFindable(satellites, isLive ? tracks : new Map()),
    [satellites, tracks, isLive],
  )
  const cities = useCityStore((state) => state.list)
  const haveCitiesFailed = useCityStore((state) => state.hasFailed)
  const loadCities = useCityStore((state) => state.load)
  const matches = useMemo(() => findEverything(all, cities, query), [all, cities, query])

  return (
    <Dialog name="search" title={text.search.title} at="top" onClose={onClose}>
      {(close) => (
        <SearchBox
          label={text.search.label}
          listLabel={text.search.list}
          query={query}
          onQuery={(typed) => {
            setQuery(typed)
            // Not before, because it is a large download that opening the search does not need.
            if (typed.trim() !== '') loadCities()
          }}
          matches={matches.slice(0, MOST_SHOWN)}
          keyOf={(one) => ('landmark' in one ? one.landmark : keyOf(one.object))}
          onChoose={(one) => {
            // First, so that the focus goes back to the button, and from there to the card.
            close()
            if ('landmark' in one) showLandmark(one.landmark)
            else showObject(one.object)
          }}
          status={[
            describeResults(query, matches.length, isLive),
            query.trim() !== '' && !cities && describeCities(haveCitiesFailed),
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {(one) => (
            <>
              {one.name}
              <OptionDetail>
                {'number' in one && one.number
                  ? text.search.numbered(one.kind, one.number)
                  : one.kind}
              </OptionDetail>
            </>
          )}
        </SearchBox>
      )}
    </Dialog>
  )
}

const describeCities = (hasFailed: boolean) =>
  hasFailed ? text.search.citiesFailed : text.search.citiesLoading

function describeResults(query: string, count: number, isLive: boolean): string {
  if (query.trim() === '') return text.search.hint(isLive && HAS_PLANES)
  if (count === 0) return isLive || !HAS_PLANES ? text.search.none : text.search.noneScrubbed
  if (count > MOST_SHOWN) return text.search.tooMany(MOST_SHOWN, count)
  return text.search.found(count)
}
