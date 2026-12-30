import { LandmarkCard } from '../card/LandmarkCard.tsx'
import { CityCard } from './CityCard.tsx'

/** The card of whichever Landmark is picked out. */
export default function LandmarkCards() {
  return (
    <>
      <LandmarkCard />
      <CityCard />
    </>
  )
}
