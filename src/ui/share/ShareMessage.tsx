import { useShareStore } from '../../store/share-store.ts'
import { Notice } from '../Notice.tsx'
import { HudButton } from '../HudButton.tsx'
import { text } from '../../text/text.ts'

/** Says what went wrong with a link that was opened, until someone closes it. */
export function ShareMessage() {
  const { message, say } = useShareStore()
  return (
    <Notice>
      {message && (
        <>
          <p>{message}</p>
          <HudButton className="min-h-11" onClick={() => say(null)}>
            {text.close}
          </HudButton>
        </>
      )}
    </Notice>
  )
}
