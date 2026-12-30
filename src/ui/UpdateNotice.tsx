import { useUpdateStore } from '../store/update-store.ts'
import { text } from '../text/text.ts'
import { HudButton } from './HudButton.tsx'
import { Notice } from './Notice.tsx'

/** Offers a new version. Nothing changes until someone asks for it, or opens the site
 * afresh. It waits its turn behind other messages. */
export function UpdateNotice({ isWaiting = false }: { isWaiting?: boolean }) {
  const { update, dismiss } = useUpdateStore()
  return (
    <Notice>
      {update && !isWaiting && (
        <>
          <p>{text.update.ready}</p>
          <HudButton className="min-h-11" onClick={update}>
            {text.update.use}
          </HudButton>
          <HudButton className="min-h-11" onClick={dismiss}>
            {text.update.later}
          </HudButton>
        </>
      )}
    </Notice>
  )
}
