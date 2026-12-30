import type { ReactNode } from 'react'
import type { City } from '../../data/cities/cities.ts'
import { findLandmark } from '../../data/landmarks/landmarks.ts'
import { loadLandFacts } from '../../data/landmarks/load-facts.ts'
import { cityLandmark, findCity, readCityId, useCityStore } from '../../store/city-store.ts'
import { currentTime, useClockStore } from '../../store/clock-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { text } from '../../text/text.ts'
import { Button } from '../Button.tsx'
import { CardFrame } from '../card/CardFrame.tsx'
import { Failure, LandmarkLink, List, StoryPart } from '../card/LandmarkCard.tsx'
import { CityIcon, SkyIcon } from '../icons.tsx'
import { useLoaded } from '../useLoaded.ts'
import { describeCity, findCapitalOf, type CityLabel } from './describe-city.ts'

const words = text.cityCard

/** The card of the City that is picked out on the globe, or nothing. */
export function CityCard() {
  const picked = useLandmarkStore((state) => state.picked)
  return picked !== null && readCityId(picked) !== null && <Card key={picked} landmark={picked} />
}

function Card({ landmark }: { landmark: string }) {
  const clear = useLandmarkStore((state) => state.clear)
  const { list, hasFailed, load } = useCityStore()
  const city = useCityStore((state) => findCity(landmark, state))

  return (
    <CardFrame
      title={city?.name ?? words.city}
      kind={city?.isCapital ? words.capital : words.city}
      icon={<CityIcon />}
      onClose={clear}
      actions={
        city && (
          <Button onClick={() => seeSkyFrom(city)}>
            <SkyIcon className="cramped:hidden" />
            {words.skyFromHere}
          </Button>
        )
      }
    >
      {city ? (
        <Details city={city} />
      ) : list ? (
        <p>{words.missing}</p>
      ) : hasFailed ? (
        <Failure onRetry={load}>{words.failed}</Failure>
      ) : (
        <p className="text-muted">{words.loading}</p>
      )}
    </CardFrame>
  )
}

function Details({ city }: { city: City }) {
  const place = useObserverStore((state) => state.place)
  // The local time follows the clock.
  useClockStore((state) => state.time)
  const isKidMode = useSettingsStore((state) => state.kidMode)
  useSettingsStore((state) => state.units)
  // Without the facts, the card still says that it is a Capital, and where it is.
  const [facts] = useLoaded(loadLandFacts)
  const capitalOf = facts.status === 'ready' ? findCapitalOf(facts.value, city) : []
  const land = city.land === null ? null : findLandmark(city.land)

  const labels: Partial<Record<CityLabel, string>> = isKidMode ? words.kidLabels : words.labels
  const rows: (readonly [CityLabel, ReactNode])[] = [
    [
      'capitalOf',
      capitalOf.length > 0 && (
        <List
          items={capitalOf.map((one) => ({
            key: one.land,
            value: <LandmarkLink id={one.land} />,
            note: one.role && text.landmark.roles[one.role],
          }))}
        />
      ),
    ],
    [
      land?.kind === 'country' ? 'country' : 'territory',
      // A Capital's own land is there already.
      !capitalOf.some((one) => one.land === city.land) &&
        (land ? <LandmarkLink id={land.id} /> : city.country),
    ],
    ...describeCity(city, place, currentTime()),
  ]
  return (
    <>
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

      <StoryPart id={cityLandmark(city)} land={city.land ?? undefined} isKidMode={isKidMode} />
    </>
  )
}

/** The same as choosing the City by hand as the Observer's place, and then the Sky View. */
function seeSkyFrom({ name, latitude, longitude, heightKm }: City) {
  useObserverStore.getState().choosePlace({ name, latitude, longitude, heightKm })
  useViewStore.getState().choose('sky')
}
