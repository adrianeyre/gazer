import { useState } from 'react'
import { useObserverStore } from '../../store/observer-store.ts'
import { HudButton } from '../HudButton.tsx'
import { PlaceIcon } from '../icons.tsx'
import { PlaceDialog } from './PlaceDialog.tsx'
import { useTourStore } from '../../store/tour-store.ts'
import { text } from '../../text/text.ts'

/** Shows the Observer's place and opens the dialog to change it. The dialog opens
 * itself while there is none, unless the tour is asking for one. */
export function PlaceControl() {
  const place = useObserverStore((state) => state.place)
  const [isOpen, setIsOpen] = useState(() => place === null && !useTourStore.getState().isOpen)

  return (
    <>
      <HudButton
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
        className="max-w-full min-w-0 xl:max-w-60"
      >
        {place ? (
          <>
            <PlaceIcon className="text-muted cramped:hidden" />
            <span className="truncate">
              <span className="sr-only">{text.place.change}</span> {place.name}
            </span>
          </>
        ) : (
          text.place.choose
        )}
      </HudButton>
      {isOpen && <PlaceDialog onClose={() => setIsOpen(false)} />}
    </>
  )
}
