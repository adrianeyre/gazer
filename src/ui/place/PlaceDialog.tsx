import { useObserverStore } from '../../store/observer-store.ts'
import { text } from '../../text/text.ts'
import { Dialog } from '../Dialog.tsx'
import { PlaceChooser } from './PlaceChooser.tsx'

/** Asks for the Observer's place. */
export function PlaceDialog({ onClose }: { onClose: () => void }) {
  const hasPlace = useObserverStore(({ place }) => place !== null)
  return (
    <Dialog
      name="place"
      title={text.place.title}
      closeLabel={hasPlace ? text.close : text.place.notNow}
      onClose={onClose}
    >
      {(close) => <PlaceChooser onChosen={close} />}
    </Dialog>
  )
}
