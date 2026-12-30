import type { CameraName } from '../../data/cameras/cameras.ts'

/** Why a camera cannot show anything, or `ready` when it can. */
export type CameraState = 'scrubbed' | 'kid' | 'offline' | 'ready'

interface Situation {
  isLive: boolean
  isKidMode: boolean
  isOnline: boolean
}

export function cameraState(
  camera: CameraName,
  { isLive, isKidMode, isOnline }: Situation,
): CameraState {
  if (camera === 'iss' && isKidMode) return 'kid'
  if (!isLive) return 'scrubbed'
  return isOnline ? 'ready' : 'offline'
}
