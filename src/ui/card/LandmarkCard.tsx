import { useCallback, useState, type ReactNode } from 'react'
import type { ContinentFacts, LandFacts, LandmarkFacts } from '../../data/landmarks/facts.ts'
import { flagOf } from '../../data/landmarks/flags.ts'
import {
  COUNTRIES,
  findLandmark,
  type Continent,
  type Land,
  type Landmark,
  type LandmarkId,
  type Territory,
} from '../../data/landmarks/landmarks.ts'
import { loadLandFacts } from '../../data/landmarks/load-facts.ts'
import { deviceTimeZone, timeZoneOf } from '../../data/time-zone.ts'
import { cityLandmark, readCityId, useCityStore } from '../../store/city-store.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { DISPUTED } from '../../text/disputed.ts'
import { loadStory } from '../../text/stories/load-stories.ts'
import { text } from '../../text/text.ts'
import { GlobeIcon } from '../icons.tsx'
import { formatArea, formatDistance, formatHeight, formatLarge, formatNumber } from '../units.ts'
import { useLoaded } from '../useLoaded.ts'
import { CardFrame } from './CardFrame.tsx'
import { LessonView } from './LessonView.tsx'
import { formatLocalTime, formatZones } from './zone-times.ts'

const words = text.landmark

/** The card of the Landmark that is picked out, or nothing. */
export function LandmarkCard() {
  const picked = useLandmarkStore((state) => state.picked)
  const landmark = picked === null ? null : findLandmark(picked)
  return landmark && <Card key={landmark.id} landmark={landmark} />
}

function Card({ landmark }: { landmark: Landmark }) {
  const clear = useLandmarkStore((state) => state.clear)
  const [facts, retry] = useLoaded(loadLandFacts)
  // The words and the numbers come from these.
  const isKidMode = useSettingsStore((state) => state.kidMode)
  useSettingsStore((state) => state.units)

  return (
    <CardFrame
      title={landmark.name}
      kind={words.kinds[landmark.kind]}
      icon={<Flag landmark={landmark} />}
      onClose={clear}
    >
      {landmark.kind === 'territory' && <Status territory={landmark} isKidMode={isKidMode} />}
      {facts.status === 'loading' && <p className="text-muted">{words.loading}</p>}
      {facts.status === 'failed' && <Failure onRetry={retry}>{words.failed}</Failure>}
      {facts.status === 'ready' &&
        (landmark.kind === 'continent' ? (
          <ContinentRows continent={landmark} facts={facts.value} />
        ) : (
          <LandRows land={landmark} facts={facts.value.lands[landmark.id]} />
        ))}
      {landmark.kind === 'continent' && (
        <p className="mt-3 text-muted">{isKidMode ? words.kidHowMany : words.howMany}</p>
      )}
      {landmark.kind === 'territory' && (
        <p className="mt-3 text-muted">{isKidMode ? words.kidRule : words.rule}</p>
      )}
      <StoryPart id={landmark.id} isKidMode={isKidMode} />
    </CardFrame>
  )
}

/** Its flag, or a globe if it has none or the picture cannot be loaded. */
function Flag({ landmark }: { landmark: Landmark }) {
  const [hasFailed, setHasFailed] = useState(false)
  const url = flagOf(landmark.id)
  if (!url || hasFailed) return <GlobeIcon />
  return (
    <span className="relative isolate">
      <img
        src={url}
        alt={words.flag(landmark.name)}
        width={56}
        height={42}
        onError={() => setHasFailed(true)}
        // Under a red tint alone, red and white would look the same.
        className="block h-10.5 w-14 rounded border border-ink/25 [[data-theme=red]_&]:grayscale"
      />
      <span className="red-tint absolute inset-0" />
    </span>
  )
}

export function Failure({ onRetry, children }: { onRetry: () => void; children: ReactNode }) {
  return (
    <p role="alert">
      {children}{' '}
      <button type="button" onClick={onRetry} className={LINK}>
        {words.tryAgain}
      </button>
    </p>
  )
}

/** How a Territory belongs to its Country, or who disputes it. */
function Status({ territory, isKidMode }: { territory: Territory; isKidMode: boolean }) {
  const dispute = territory.tie === 'disputed' ? DISPUTED[territory.id] : undefined
  if (territory.tie !== 'disputed') return <p className="mb-3">{words.ties[territory.tie]}</p>
  return (
    <p className="mb-3">
      <strong>{words.disputed}</strong> {isKidMode ? dispute?.kid : dispute?.standard}
    </p>
  )
}

type Label = keyof typeof words.labels
type Row = readonly [label: Label, value: ReactNode]

/** What a card says, a line for each thing. What is not known is left out. */
function Rows({ rows }: { rows: readonly Row[] }) {
  const isKidMode = useSettingsStore((state) => state.kidMode)
  const labels: Partial<Record<Label, string>> = isKidMode ? words.kidLabels : words.labels
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 tabular-nums cramped:block">
      {rows.map(([key, value]) => {
        const label = labels[key]
        if (!label || !value) return null
        return (
          <div key={key} className="contents">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 wrap-break-word cramped:mb-2">{value}</dd>
          </div>
        )
      })}
    </dl>
  )
}

const LINK =
  'cursor-pointer rounded-sm text-left text-ink underline underline-offset-2 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink pointer-coarse:py-1.5'

/** The name of another Landmark, which opens its card. That of a City has to be given. */
export function LandmarkLink({ id, name }: { id: LandmarkId; name?: string }) {
  const pick = useLandmarkStore((state) => state.pick)
  const loadCities = useCityStore((state) => state.load)
  return (
    <button
      type="button"
      onClick={() => {
        // Its card comes from the list.
        if (readCityId(id) !== null) loadCities()
        pick(id)
      }}
      className={LINK}
    >
      {name ?? findLandmark(id)?.name}
    </button>
  )
}

function LandRows({ land, facts }: { land: Land; facts: LandFacts | undefined }) {
  const localTime = useLocalTime(facts)
  if (!facts) return null
  const { capitals = [], population, areaKm2, languages, currencies, highest, neighbours } = facts
  const isTown = capitals.every(({ role }) => role === 'mainTown')
  const owner = land.kind === 'territory' && land.of && <LandmarkLink id={land.of} />
  // These are not a part of the Country that they are tied to.
  const isLoose = land.kind === 'territory' && (land.tie === 'crown' || land.tie === 'association')

  return (
    <Rows
      rows={[
        [isLoose ? 'linkedTo' : 'belongsTo', owner],
        [
          isTown ? 'mainTown' : capitals.length > 1 ? 'capitals' : 'capital',
          capitals.length > 0 && (
            <List
              items={capitals.map(({ name, role, geonameId }) => ({
                key: name,
                value: geonameId ? (
                  <LandmarkLink id={cityLandmark({ id: geonameId })} name={name} />
                ) : (
                  name
                ),
                note: role && !isTown ? words.roles[role] : null,
              }))}
            />
          ),
        ],
        [
          'continent',
          <span key="continent">
            <LandmarkLink id={land.continent} />
            {land.alsoIn && (
              <>
                {words.andPartly}
                <LandmarkLink id={land.alsoIn} />
              </>
            )}
          </span>,
        ],
        ['population', population && formatPopulation(population)],
        ['area', formatArea(areaKm2)],
        ['languages', languages?.join(', ')],
        ['currency', currencies?.join(', ')],
        ['localTime', localTime?.now],
        ['timeZones', localTime?.zones],
        ['highest', highest && words.heightOf(highest.name, formatHeight(highest.heightM))],
        ['neighbours', neighbours.length > 0 ? <Links ids={neighbours} /> : words.noNeighbours],
      ]}
    />
  )
}

/** The time in the Capital of a land, and what its clocks show elsewhere. It follows the clock. */
function useLocalTime(facts: LandFacts | undefined) {
  useClockStore((state) => state.time)
  const place = useObserverStore((state) => state.place)
  const [zone] = facts?.timeZones ?? []
  if (!facts || !zone) return null
  const time = currentTime()
  const now = formatLocalTime(time, zone, place ? timeZoneOf(place) : deviceTimeZone())
  const [capital] = facts.capitals ?? []
  const isOneOfSeveral = facts.timeZones.length > 1 && capital
  return {
    now: isOneOfSeveral ? words.timeIn(now, capital.name) : now,
    zones: formatZones(time, facts.timeZones),
  }
}

const formatPopulation = ({ count, year }: { count: number; year: number }) =>
  words.yearOf(formatLarge(count), year)

function ContinentRows({ continent, facts }: { continent: Continent; facts: LandmarkFacts }) {
  const { areaKm2, population, highest, longestRiver }: ContinentFacts =
    facts.continents[continent.id]
  const countries = COUNTRIES.filter((country) => country.continent === continent.id)
  const areaOf = ({ id }: Land) => facts.lands[id]?.areaKm2 ?? 0
  const [largest] = countries.toSorted((a, b) => areaOf(b) - areaOf(a))
  return (
    <Rows
      rows={[
        ['area', formatArea(areaKm2)],
        ['population', population && formatPopulation(population)],
        ['countries', countries.length > 0 && formatNumber(countries.length)],
        ['largest', largest && <LandmarkLink id={largest.id} />],
        [
          'highest',
          <span key="highest">
            {words.heightOf(highest.name, formatHeight(highest.heightM))}
            {highest.land && (
              <>
                {', '}
                <LandmarkLink id={highest.land} />
              </>
            )}
          </span>,
        ],
        [
          'river',
          longestRiver && words.heightOf(longestRiver.name, formatDistance(longestRiver.lengthKm)),
        ],
      ]}
    />
  )
}

/** Each on a line of its own, because some have notes. */
export const List = ({ items }: { items: readonly ListItem[] }) =>
  items.map(({ key, value, note }) => (
    <span key={key} className="block">
      {value}
      {note && words.withNote('', note)}
    </span>
  ))
interface ListItem {
  key: string
  value: ReactNode
  note: string | null
}

const Links = ({ ids }: { ids: readonly LandmarkId[] }) =>
  ids.map((id, index) => (
    <span key={id}>
      {index > 0 && ', '}
      <LandmarkLink id={id} />
    </span>
  ))

interface StoryPartProps {
  id: LandmarkId
  land?: LandmarkId | undefined
  isKidMode: boolean
}

/** "Learn more", if the Landmark has a story. A City also needs the land that it is in. */
export function StoryPart({ id, land, isKidMode }: StoryPartProps) {
  const units = useSettingsStore((state) => state.units)
  const [story, retry] = useLoaded(useCallback(() => loadStory(id, land), [id, land]))
  if (story.status === 'failed') {
    return (
      <div className="mt-4">
        <Failure onRetry={retry}>{words.storyFailed}</Failure>
      </div>
    )
  }
  if (story.status === 'loading' || !story.value) return null
  const told = isKidMode ? story.value.kid : story.value.standard
  return (
    <LessonView
      paragraphs={[typeof told === 'string' ? told : told[units]]}
      sources={story.value.sources}
    />
  )
}
