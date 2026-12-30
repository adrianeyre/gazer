import { create } from 'zustand'
import { useAimStore } from './aim-store.ts'
import { usePhoneStore } from './phone-store.ts'

/** The Sky View, from the Observer's place, the Globe View, from space, or the Solar System View. */
export type MainView = 'sky' | 'globe' | 'solar'
/** The Object Detail View is reached only from a card in one of the others. */
export type View = MainView | 'detail'

interface ViewStore {
  view: View
  /** The view that the Object Detail View goes back to, or that is open now. */
  mainView: MainView
  /** Whether the open view was come back to. It must then be left as it was. */
  isBack: boolean
  choose: (view: MainView) => void
  openDetail: () => void
  goBack: () => void
}

/** Only the sky can be steered by pointing the phone. */
function leaveSky() {
  if (usePhoneStore.getState().status !== 'off') usePhoneStore.getState().stop()
}

/** Which view is open. The clock, the filters and the selection have stores of their own. */
export const useViewStore = create<ViewStore>()((set, get) => {
  return {
    view: 'sky',
    mainView: 'sky',
    isBack: false,
    choose: (view) => {
      if (view !== 'sky') leaveSky()
      // Nothing there can be followed.
      if (view === 'solar') useAimStore.getState().stop()
      set({ view, mainView: view, isBack: false })
    },
    openDetail: () => {
      leaveSky()
      // Otherwise the view would have moved on by the time someone comes back to it.
      useAimStore.getState().stop()
      set({ view: 'detail' })
    },
    goBack: () => {
      if (get().view === 'detail') set({ view: get().mainView, isBack: true })
    },
  }
})
