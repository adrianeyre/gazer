import { useEffect, useRef } from 'react'
import { useViewStore } from '../store/view-store.ts'
import { text } from '../text/text.ts'
import { BackIcon } from './icons.tsx'
import { HudButton } from './HudButton.tsx'

/** Leaves the Object Detail View for whichever view it was opened from. */
export function BackButton() {
  const button = useRef<HTMLButtonElement>(null)
  const { mainView, goBack } = useViewStore()

  useEffect(() => {
    // The button that was pressed to come here has gone.
    if (document.activeElement === document.body) button.current?.focus({ preventScroll: true })
  }, [])

  return (
    <HudButton ref={button} onClick={goBack}>
      <BackIcon />
      {text.detail.back[mainView]}
    </HudButton>
  )
}
