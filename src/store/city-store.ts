import { create } from 'zustand'
import { loadCities, prepareSearch, type City, type CityList } from '../data/cities/cities.ts'

/** How a City's identity starts, before its GeoNames number. */
const PREFIX = 'city:'

/** A City's identity among the Landmarks. Shared links hold it. */
export const cityLandmark = ({ id }: Pick<City, 'id'>): string => `${PREFIX}${id}`

/** The GeoNames number in a Landmark's identity, or null if it is not a City's. */
export function readCityId(landmark: string): number | null {
  const [, digits] = /^city:([1-9]\d{0,9})$/.exec(landmark) ?? []
  return digits === undefined ? null : Number(digits)
}

interface CityStore {
  /** The largest first, or null until it has been downloaded. */
  list: CityList | null
  byId: ReadonlyMap<number, City>
  /** Whether the last download failed, and no other has started. */
  hasFailed: boolean
  /** Downloads the list, unless it is here or on its way. */
  load: () => void
}

let isLoading = false

/** The list of Cities, which is downloaded once, when something first needs it. */
export const useCityStore = create<CityStore>()((set, get) => ({
  list: null,
  byId: new Map(),
  hasFailed: false,
  load: () => {
    if (get().list || isLoading) return
    isLoading = true
    set({ hasFailed: false })
    loadCities()
      .then(
        (list) => {
          set({ list, byId: new Map(list.map(({ city }) => [city.id, city])) })
          prepareSearch(list)
        },
        () => set({ hasFailed: true }),
      )
      .finally(() => {
        isLoading = false
      })
  },
}))

/** The City that a Landmark's identity means, or null if it is not one or the list is not here yet. */
export function findCity(
  landmark: string | null,
  { byId }: Pick<CityStore, 'byId'> = useCityStore.getState(),
): City | null {
  const id = landmark === null ? null : readCityId(landmark)
  return id === null ? null : (byId.get(id) ?? null)
}
