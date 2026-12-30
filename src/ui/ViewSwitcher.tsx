import { useViewStore, type MainView } from '../store/view-store.ts'
import { GlobeIcon, SkyIcon, SolarIcon, type Icon } from './icons.tsx'
import { Segments } from './Segments.tsx'
import { text } from '../text/text.ts'

const VIEWS: readonly (readonly [view: MainView, name: string, picture: Icon])[] = [
  ['sky', text.views.sky, SkyIcon],
  ['globe', text.views.globe, GlobeIcon],
  ['solar', text.views.solar, SolarIcon],
]

/** Moves between the Sky View, the Globe View and the Solar System View. */
export function ViewSwitcher() {
  const { mainView, choose } = useViewStore()
  return <Segments label={text.views.label} options={VIEWS} chosen={mainView} onChoose={choose} />
}
