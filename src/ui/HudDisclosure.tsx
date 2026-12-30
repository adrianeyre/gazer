import { useId, useState, type ReactNode } from 'react'
import { HudButton } from './HudButton.tsx'

interface Props {
  label: ReactNode
  /**
   * What the button opens beside itself. It must put the `id` on its outermost element, and may call
   * `close`.
   */
  children: (id: string, close: () => void) => ReactNode
  className?: string
  isInBar?: boolean
}

/**
 * A button over the sky that opens a panel. The panel stays open while the sky is dragged, until the
 * button or Escape is pressed.
 */
export function HudDisclosure({ label, children, className = '', isInBar = false }: Props) {
  const panelId = useId()
  const buttonId = useId()
  const [isOpen, setIsOpen] = useState(false)

  function close() {
    setIsOpen(false)
    // The focus may be on something that is about to go.
    document.getElementById(buttonId)?.focus()
  }

  return (
    // Escape works from anywhere inside, and is only a shortcut for the button.
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      className="relative"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !isOpen) return
        // Otherwise it would close a card too.
        event.preventDefault()
        close()
      }}
    >
      <HudButton
        id={buttonId}
        className={className}
        isInBar={isInBar}
        aria-expanded={isOpen}
        aria-controls={isOpen ? panelId : undefined}
        onClick={() => setIsOpen(!isOpen)}
      >
        {label}
      </HudButton>
      {isOpen && children(panelId, close)}
    </div>
  )
}
