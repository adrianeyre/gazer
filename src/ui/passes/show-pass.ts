import type { VisiblePass } from '../../data/satellites/visible-passes.ts'
import { useAimStore } from '../../store/aim-store.ts'
import { useClockStore } from '../../store/clock-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useViewStore } from '../../store/view-store.ts'

/**
 * How far inside the pass to keep the clock. A satellite that is highest as it comes out of the
 * Earth's shadow would otherwise still be shown as hidden, as the sky itself is worked out only every
 * 5 seconds.
 */
const INSIDE_MS = 5000

/** Moves the clock to the peak of a Visible Pass, turns the view to it and opens its card. */
export function showPass({ catalogueNumber, start, peak, end }: VisiblePass) {
  const satellite = { kind: 'satellite', catalogueNumber } as const
  const { run, jump } = useClockStore.getState()
  // A clock that runs fast would be past the peak at once.
  run(1)
  const inside = Math.min(INSIDE_MS, (end.time - start.time) / 2)
  jump(new Date(Math.min(end.time - inside, Math.max(start.time + inside, peak.time))))
  // It is for looking up at, which the globe cannot show.
  useViewStore.getState().choose('sky')
  useLayerStore.getState().reveal(satellite)
  useSelectionStore.getState().select(satellite)
  useAimStore.getState().turnTo(peak)
}
