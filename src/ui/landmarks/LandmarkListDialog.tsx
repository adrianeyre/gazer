import {
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import type { City } from '../../data/cities/cities.ts'
import type { LandmarkId } from '../../data/landmarks/landmarks.ts'
import { cityLandmark, useCityStore } from '../../store/city-store.ts'
import { useLandmarkListStore } from '../../store/landmark-list-store.ts'
import { text } from '../../text/text.ts'
import { Button } from '../Button.tsx'
import { Dialog } from '../Dialog.tsx'
import { NextIcon, OpenIcon } from '../icons.tsx'
import { ROW } from '../row.ts'
import { showLandmark } from '../search/show-landmark.ts'
import { formatNumber } from '../units.ts'
import {
  listLandmarks,
  narrowLandmarks,
  type ListedContinent,
  type ListedLand,
} from './list-landmarks.ts'

const words = text.landmarkList

/** Every Landmark in words, for whoever cannot see the globe or point at it. */
export default function LandmarkListDialog() {
  const load = useCityStore((state) => state.load)
  useEffect(load, [load])
  const closeList = useLandmarkListStore((state) => state.close)
  const leaveFor = useLandmarkListStore((state) => state.leaveFor)

  return (
    <Dialog name="landmarks" title={words.title} width="wide" onClose={closeList}>
      {(close) => (
        <Contents
          onChoose={(landmark) => {
            // First, so that the focus goes back to the button, and from there to the card.
            close()
            leaveFor(landmark)
            showLandmark(landmark)
          }}
        />
      )}
    </Dialog>
  )
}

type OnChoose = (landmark: LandmarkId) => void

function Contents({ onChoose }: { onChoose: OnChoose }) {
  const id = useId()
  const query = useLandmarkListStore((state) => state.query)
  const search = useLandmarkListStore((state) => state.search)
  const cities = useCityStore((state) => state.list)
  // The box keeps up with typing, and the list follows when it can.
  const wanted = useDeferredValue(query).trim()
  const narrowed = useMemo(
    () => (wanted === '' ? null : narrowLandmarks(cities, wanted)),
    [cities, wanted],
  )

  return (
    <>
      <p className="text-sm text-muted">{words.intro}</p>
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-narrow`} className="font-semibold">
          {words.narrow}
        </label>
        <input
          id={`${id}-narrow`}
          type="search"
          autoComplete="off"
          spellCheck={false}
          value={query}
          aria-describedby={`${id}-status`}
          onChange={(event) => search(event.target.value)}
          className="rounded-lg border border-ink/40 bg-ink/5 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        />
        <output id={`${id}-status`} className="text-sm text-muted">
          {narrowed ? describeFound(narrowed) : words.narrowHint}
        </output>
        <CityListState />
      </div>
      {narrowed ? (
        narrowed.continents.map((continent) => (
          <NarrowedContinent key={continent.id} continent={continent} onChoose={onChoose} />
        ))
      ) : (
        <div className="flex flex-col gap-2">
          {listLandmarks(cities).map((continent) => (
            <Continent key={continent.id} continent={continent} onChoose={onChoose} />
          ))}
        </div>
      )}
    </>
  )
}

function describeFound({ found, shown }: { found: number; shown: number }): string {
  if (found === 0) return words.none
  return shown < found ? words.tooMany(shown, found) : words.found(found)
}

/** Says so while the Cities are missing. */
function CityListState() {
  const { list, hasFailed, load } = useCityStore()
  if (list) return null
  if (!hasFailed) return <output className="text-sm">{words.loading}</output>
  return (
    <div role="alert" className="flex flex-col items-start gap-3">
      <p>{words.failed}</p>
      <Button look="other" onClick={load}>
        {words.tryAgain}
      </Button>
    </div>
  )
}

interface ContinentProps {
  continent: ListedContinent
  onChoose: OnChoose
}

function Continent({ continent: { id, name, lands }, onChoose }: ContinentProps) {
  const isOpen = useLandmarkListStore((state) => state.continent === id)
  const toggle = useLandmarkListStore((state) => state.toggleContinent)
  const partId = useId()
  return (
    <section>
      <h3 className="text-lg font-semibold">
        <Toggle isOpen={isOpen} controls={partId} onToggle={() => toggle(id)}>
          {name}{' '}
          <span className="font-sans text-sm font-normal text-muted">
            {lands.length > 0 && words.lands(lands.length)}
          </span>
        </Toggle>
      </h3>
      <div id={partId} hidden={!isOpen} className="ml-3 border-l border-ink/20 pl-3">
        {isOpen && (
          <>
            <CardRow landmark={id} name={words.about(name)} onChoose={onChoose} />
            {lands.length === 0 && <p className="px-3 py-2 text-sm text-muted">{words.noLands}</p>}
            {lands.map((land) => (
              <Land key={land.key} land={land} onChoose={onChoose} />
            ))}
          </>
        )}
      </div>
    </section>
  )
}

function Land({ land, onChoose }: { land: ListedLand; onChoose: OnChoose }) {
  const { key, name, hasCard, cities } = land
  const isOpen = useLandmarkListStore((state) => state.land === key)
  const toggle = useLandmarkListStore((state) => state.toggleLand)
  const isHere = useCityStore((state) => state.list !== null)
  const partId = useId()
  return (
    <section>
      <h4 className="font-semibold">
        <Toggle isOpen={isOpen} controls={partId} onToggle={() => toggle(key)}>
          {name}{' '}
          <span className="font-sans text-sm font-normal text-muted">
            {cities.length > 0 && words.cityCount(cities.length)}
          </span>
        </Toggle>
      </h4>
      <div id={partId} hidden={!isOpen} className="ml-3 border-l border-ink/20 pl-3">
        {isOpen && (
          <>
            {hasCard && <CardRow landmark={key} name={words.about(name)} onChoose={onChoose} />}
            {cities.length > 0 && <LongCityList land={land} onChoose={onChoose} />}
            {cities.length === 0 && isHere && (
              <p className="px-3 py-2 text-sm text-muted">{words.noCities}</p>
            )}
          </>
        )}
      </div>
    </section>
  )
}

/** A land can have thousands of Cities, so only some are on the page until someone asks for more. */
function LongCityList({ land, onChoose }: { land: ListedLand; onChoose: OnChoose }) {
  const most = useLandmarkListStore((state) => state.most)
  const showMore = useLandmarkListStore((state) => state.showMore)
  const list = useRef<HTMLDivElement>(null)
  const before = useRef(most)

  useEffect(() => {
    // Go on reading from the first of those that were added.
    if (most > before.current) list.current?.querySelectorAll('button')[before.current]?.focus()
    before.current = most
  }, [most])

  return (
    <div ref={list}>
      <CityRows land={land} cities={land.cities.slice(0, most)} onChoose={onChoose} />
      {land.cities.length > most && (
        <div className="px-3 py-2">
          <Button look="other" onClick={showMore}>
            {words.more(land.name)}
          </Button>
        </div>
      )}
    </div>
  )
}

/** What matches, with every heading open. */
function NarrowedContinent({ continent: { id, name, lands }, onChoose }: ContinentProps) {
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-lg font-semibold">{name}</h3>
      <CardRow landmark={id} name={words.about(name)} onChoose={onChoose} />
      {lands.map((land) => (
        <section key={land.key} className="ml-3 border-l border-ink/20 pl-3">
          <h4 className="px-3 pt-2 font-semibold">{land.name}</h4>
          {land.hasCard && (
            <CardRow landmark={land.key} name={words.about(land.name)} onChoose={onChoose} />
          )}
          {land.cities.length > 0 && (
            <CityRows land={land} cities={land.cities} onChoose={onChoose} />
          )}
        </section>
      ))}
    </section>
  )
}

interface CityRowsProps {
  land: ListedLand
  cities: readonly City[]
  onChoose: OnChoose
}

function CityRows({ land, cities, onChoose }: CityRowsProps) {
  const headingId = useId()
  return (
    <>
      <h5 id={headingId} className="px-3 pt-2 text-sm font-semibold text-muted">
        {words.citiesIn(land.name)}
      </h5>
      {/* The buttons take the keys. This only moves between them. */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <ul aria-labelledby={headingId} onKeyDown={moveBetweenRows}>
        {cities.map((city) => (
          <li key={city.id}>
            <CardRow
              landmark={cityLandmark(city)}
              name={city.name}
              detail={describeCity(city)}
              onChoose={onChoose}
            />
          </li>
        ))}
      </ul>
    </>
  )
}

/** The arrow keys, Home and End go through a list, which is quicker than Tab. */
function moveBetweenRows(event: KeyboardEvent<HTMLUListElement>) {
  const rows = [...event.currentTarget.querySelectorAll('button')]
  const now = rows.findIndex((row) => row === document.activeElement)
  const next = { ArrowDown: now + 1, ArrowUp: now - 1, Home: 0, End: rows.length - 1 }[event.key]
  if (now < 0 || next === undefined) return
  event.preventDefault()
  rows[Math.min(rows.length - 1, Math.max(0, next))]?.focus()
}

function describeCity({ isCapital, region, population }: City): string {
  return [
    isCapital ? words.capital : '',
    region,
    population === null ? '' : words.people(formatNumber(population, 3)),
  ]
    .filter((part) => part !== '')
    .join('. ')
}

interface ToggleProps {
  isOpen: boolean
  controls: string
  onToggle: () => void
  children: ReactNode
}

function Toggle({ isOpen, controls, onToggle, children }: ToggleProps) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-controls={controls}
      onClick={onToggle}
      className={`${ROW} kid:min-h-14 kid:text-lg`}
    >
      <span className="min-w-0 flex-1 wrap-break-word">{children}</span>
      <OpenIcon className={`text-muted ${isOpen ? 'rotate-180' : ''}`} />
    </button>
  )
}

interface CardRowProps {
  landmark: LandmarkId
  name: string
  detail?: string
  onChoose: OnChoose
}

/** Opens a card. After it closes, the focus comes back here. */
function CardRow({ landmark, name, detail, onChoose }: CardRowProps) {
  const wasChosen = useLandmarkListStore((state) => state.chosen === landmark)
  return (
    <button
      type="button"
      data-first-focus={wasChosen || undefined}
      onClick={() => onChoose(landmark)}
      className={`${ROW} kid:min-h-14 kid:text-lg`}
    >
      <span className="min-w-0 flex-1">
        <span className="block wrap-break-word">{name}</span>{' '}
        {detail && <span className="block text-sm text-muted kid:text-base">{detail}</span>}
      </span>
      <NextIcon className="text-muted" />
    </button>
  )
}
