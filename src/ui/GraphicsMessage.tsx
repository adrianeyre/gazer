import { useState } from 'react'
import { useGraphicsStore, type GraphicsStatus } from '../store/graphics-store.ts'
import { text } from '../text/text.ts'
import { Button } from './Button.tsx'
import { SkyListDialog } from './list/SkyListDialog.tsx'
import { MessageScreen } from './MessageScreen.tsx'

/**
 * Takes the place of the view when it cannot be drawn. Everything else on the page still works. The
 * list stays open if the picture comes back while someone is reading it.
 */
export function GraphicsMessage({ status }: { status: GraphicsStatus }) {
  const [isListOpen, setIsListOpen] = useState(false)
  const tryAgain = useGraphicsStore((state) => state.tryAgain)
  return (
    <>
      {status === 'missing' && (
        <MessageScreen title={text.noWebGl.title}>
          <p>{text.noWebGl.why}</p>
          <p>{text.noWebGl.advice}</p>
          <p>{text.noWebGl.works}</p>
          <Button onClick={() => setIsListOpen(true)}>{text.list.title}</Button>
        </MessageScreen>
      )}
      {status === 'lost' && (
        <MessageScreen title={text.graphicsLost.title}>
          <p>{text.graphicsLost.why}</p>
          <p>{text.graphicsLost.works}</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Button onClick={tryAgain}>{text.graphicsLost.tryAgain}</Button>
            <Button look="other" onClick={() => setIsListOpen(true)}>
              {text.list.title}
            </Button>
          </div>
        </MessageScreen>
      )}
      {isListOpen && <SkyListDialog onClose={() => setIsListOpen(false)} />}
    </>
  )
}
