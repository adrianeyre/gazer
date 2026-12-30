import { useCallback, useEffect, useMemo, useState } from 'react'
import { describeArea, findCities, loadCities, type CityList } from '../../data/cities/cities.ts'
import type { NamedPlace } from '../../store/observer-store.ts'
import { Button } from '../Button.tsx'
import { OptionDetail, SearchBox } from '../SearchBox.tsx'
import { text } from '../../text/text.ts'

const MOST_SHOWN = 20

/** Finds a city by name. The city list is downloaded when this first appears. */
export function CityPicker({ onChoose }: { onChoose: (place: NamedPlace) => void }) {
  const [cities, setCities] = useState<CityList | 'loading' | 'failed'>('loading')

  const load = useCallback(() => {
    loadCities().then(setCities, () => setCities('failed'))
  }, [])
  useEffect(load, [load])

  if (cities === 'failed') {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        <p>{text.cities.failed}</p>
        <Button
          look="other"
          onClick={() => {
            setCities('loading')
            load()
          }}
        >
          {text.cities.tryAgain}
        </Button>
      </div>
    )
  }
  return <CitySearch cities={cities === 'loading' ? null : cities} onChoose={onChoose} />
}

interface SearchProps {
  /** Null while the list loads. Typing can start before then. */
  cities: CityList | null
  onChoose: (place: NamedPlace) => void
}

function CitySearch({ cities, onChoose }: SearchProps) {
  const [query, setQuery] = useState('')
  const matches = useMemo(() => (cities ? findCities(cities, query) : []), [cities, query])

  return (
    <SearchBox
      label={text.cities.label}
      listLabel={text.cities.list}
      query={query}
      onQuery={setQuery}
      matches={matches.slice(0, MOST_SHOWN)}
      keyOf={({ city }) => `${city.name}, ${describeArea(city)}`}
      onChoose={({ city: { name, latitude, longitude, heightKm } }) =>
        onChoose({ name, latitude, longitude, heightKm })
      }
      status={describeResults(cities, query, matches.length)}
    >
      {({ city, matchedName }) => (
        <>
          {city.name}
          {matchedName !== null && ` (${matchedName})`}
          <OptionDetail>{describeArea(city)}</OptionDetail>
        </>
      )}
    </SearchBox>
  )
}

function describeResults(cities: CityList | null, query: string, count: number): string {
  if (!cities) return text.cities.loading
  if (query.trim() === '') return text.cities.hint
  if (count === 0) return text.cities.none
  if (count > MOST_SHOWN) return text.cities.tooMany(MOST_SHOWN, count)
  return text.cities.found(count)
}
