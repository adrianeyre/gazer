import { create } from 'zustand'
import type { SkyDirection } from '../astro/sky-position.ts'
import { useLookStore } from './look-store.ts'
import { usePhoneStore } from './phone-store.ts'
import { useSelectionStore } from './selection-store.ts'

/** Where the view is taking itself, and where and when it set off. */
export type Aim = { from: SkyView; startedAt: number } & AimAt
type AimAt =
  /** Zooms on the way too, if it says how much of the sky to show. */
  | { kind: 'turn'; to: SkyDirection & { fieldOfView?: number } }
  /** Keeps the selected Sky Object in the middle. */
  | { kind: 'follow' }
  /** Zooms in until a constellation fills the view. */
  | { kind: 'fill'; constellation: string }

interface SkyView extends SkyDirection {
  fieldOfView: number
}

interface AimStore {
  aim: Aim | null
  /** Why following stopped, if nobody asked it to. */
  message: string | null
  /** How the sky looked before a constellation filled the view, if someone has not moved it since. */
  before: SkyView | null
  /** Turns the view to a point in the sky, and then leaves it there. */
  turnTo: (to: SkyDirection) => void
  /** Turns and zooms the view at once. */
  glideTo: (to: SkyView) => void
  /** Zooms in on a constellation. */
  fill: (constellation: string) => void
  /** Zooms back out to how the sky looked before that. */
  unfill: () => void
  /** Forgets how it looked, because someone has moved the view by hand. */
  keepView: () => void
  /** Keeps the selected Sky Object in the middle of the view until told to stop. */
  follow: () => void
  /** Leaves the view where it is. */
  stop: () => void
  /** Stops because what was followed has gone. */
  lose: (message: string) => void
  dismissMessage: () => void
}

/** Turning the view without a hand on it. `ViewMover` does the turning. */
export const useAimStore = create<AimStore>()((set, get) => {
  function start(aim: AimAt) {
    // Both cannot steer at once.
    if (usePhoneStore.getState().status !== 'off') usePhoneStore.getState().stop()
    set({ aim: { ...aim, from: viewNow(), startedAt: Date.now() }, message: null })
  }

  return {
    aim: null,
    message: null,
    before: null,
    turnTo: (to) => {
      set({ before: null })
      start({ kind: 'turn', to })
    },
    glideTo: (to) => {
      set({ before: null })
      start({ kind: 'turn', to })
    },
    fill: (constellation) => {
      // From one constellation to the next, it is still the view before the first that matters.
      set(({ before }) => ({ before: before ?? viewNow() }))
      start({ kind: 'fill', constellation })
    },
    unfill: () => {
      const { before } = get()
      if (!before) return
      set({ before: null })
      start({ kind: 'turn', to: before })
    },
    keepView: () => {
      if (get().before) set({ before: null })
    },
    follow: () => {
      set({ before: null })
      start({ kind: 'follow' })
    },
    stop: () => {
      if (get().aim) set({ aim: null })
    },
    lose: (message) => set({ aim: null, message }),
    dismissMessage: () => set({ message: null }),
  }
})

function viewNow(): SkyView {
  const { direction, fieldOfView } = useLookStore.getState()
  return { ...direction, fieldOfView }
}

export const useIsFollowing = () => useAimStore(({ aim }) => aim?.kind === 'follow')

usePhoneStore.subscribe(({ status }, before) => {
  if (status !== 'off' && before.status === 'off') useAimStore.getState().stop()
})

useSelectionStore.subscribe(({ selected }, before) => {
  if (selected === before.selected) return
  const { aim, stop, message, dismissMessage, unfill, keepView } = useAimStore.getState()
  if (!selected) unfill()
  else if (selected.kind !== 'constellation') keepView()
  if (aim?.kind === 'follow') stop()
  if (selected && message !== null) dismissMessage()
})
