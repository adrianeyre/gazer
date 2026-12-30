import { usePerformanceStore } from '../store/performance-store.ts'
import { text } from '../text/text.ts'
import { HudButton } from './HudButton.tsx'
import { Notice } from './Notice.tsx'

/** Suggests performance mode when the view has been slow. It waits its turn behind other messages. */
export function PerformanceNotice({ isWaiting = false }: { isWaiting?: boolean }) {
  const { isSuggested, accept, dismiss } = usePerformanceStore()
  return (
    <Notice>
      {isSuggested && !isWaiting && (
        <>
          <p>{text.performance.suggest}</p>
          <HudButton className="min-h-11" onClick={accept}>
            {text.performance.use}
          </HudButton>
          <HudButton className="min-h-11" onClick={dismiss}>
            {text.performance.no}
          </HudButton>
        </>
      )}
    </Notice>
  )
}
