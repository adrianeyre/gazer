import type { LandmarkId } from '../../data/landmarks/landmarks.ts'
import { useLandmarkStore } from '../../store/landmark-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useViewStore } from '../../store/view-store.ts'

/** Opens the globe turned to a Landmark, with its card, whichever view is open now. */
export function showLandmark(landmark: LandmarkId) {
  useLayerStore.getState().revealLandmark(landmark)
  if (useViewStore.getState().view !== 'globe') useViewStore.getState().choose('globe')
  useLandmarkStore.getState().pick(landmark)
}
