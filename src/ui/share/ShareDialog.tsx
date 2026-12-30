import { useId, useRef, useState } from 'react'
import { useClockStore } from '../../store/clock-store.ts'
import { useDetailStore } from '../../store/detail-store.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useViewStore } from '../../store/view-store.ts'
import { text } from '../../text/text.ts'
import { Button } from '../Button.tsx'
import { Dialog } from '../Dialog.tsx'
import { writeShared, type SharedView } from './share-link.ts'

/** What is on the screen now, as far as a link may say. */
export function currentShared(): SharedView {
  const { clock, time } = useClockStore.getState()
  const { view } = useViewStore.getState()
  const landmark = view === 'detail' ? null : useLandmarkStore.getState().picked
  return {
    view,
    time: clock.mode === 'live' ? null : time,
    object:
      view === 'detail' ? useDetailStore.getState().object : useSelectionStore.getState().selected,
    ...(landmark !== null && { landmark }),
  }
}

/** Makes a link to what is on the screen. */
export function ShareDialog({ onClose }: { onClose: () => void }) {
  const id = useId()
  const field = useRef<HTMLInputElement>(null)
  // A clock that runs would otherwise change the link while someone copies it.
  const [shared] = useState(currentShared)
  const [message, setMessage] = useState('')
  const { origin, pathname } = window.location
  const link = `${origin}${pathname}#${writeShared(shared)}`
  // Not every browser can open the device's own list of ways to share.
  const canShare = 'share' in navigator

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setMessage(text.share.copied)
    } catch {
      setMessage(text.share.copyFailed)
      field.current?.focus()
      field.current?.select()
    }
  }

  async function send() {
    try {
      await navigator.share({ title: text.appName, url: link })
    } catch {
      // Someone changed their mind, which needs no message. The link is still there to copy.
    }
  }

  return (
    <Dialog
      name="share"
      title={text.share.title}
      onClose={onClose}
      renderFooter={(close) => (
        <>
          <Button look="other" onClick={close}>
            {text.close}
          </Button>
          {canShare && (
            <Button look="other" onClick={() => void send()}>
              {text.share.send}
            </Button>
          )}
          <Button onClick={() => void copy()}>{text.share.copy}</Button>
        </>
      )}
    >
      <p>{shared.landmark ? text.share.landmarkIntro : text.share.intro}</p>
      {shared.object?.kind === 'aircraft' && <p>{text.share.planeWarning}</p>}
      <div className="flex flex-col gap-2">
        <label htmlFor={`${id}-link`} className="font-semibold">
          {text.share.link}
        </label>
        <input
          ref={field}
          id={`${id}-link`}
          type="text"
          readOnly
          value={link}
          onFocus={(event) => event.target.select()}
          className="w-full rounded-lg border border-ink/40 bg-ink/5 px-4 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        />
      </div>
      <output className={message ? 'block' : 'sr-only'}>{message}</output>
    </Dialog>
  )
}
