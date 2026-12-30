import { ISS_CATALOGUE_NUMBER } from '../satellites/satellite.ts'
import type { GoesName } from './addresses.ts'

export type CameraName = 'iss' | GoesName

export interface Camera {
  name: CameraName
  /** Names can change, and a piece of a rocket can share one. This is always the same satellite. */
  catalogueNumber: number
  shows: 'video' | 'picture'
}

/** Every Onboard Camera, in the order that the menu lists them. */
export const CAMERAS: readonly Camera[] = [
  { name: 'iss', catalogueNumber: ISS_CATALOGUE_NUMBER, shows: 'video' },
  { name: 'goes-19', catalogueNumber: 60133, shows: 'picture' },
  { name: 'goes-18', catalogueNumber: 51850, shows: 'picture' },
]

/** The Onboard Cameras on offer. Kid mode has no video, because YouTube's player leads elsewhere. */
export const listCameras = (isKidMode: boolean) =>
  CAMERAS.filter(({ shows }) => !isKidMode || shows === 'picture')

export const findCamera = (catalogueNumber: number, isKidMode: boolean): Camera | undefined =>
  listCameras(isKidMode).find((camera) => camera.catalogueNumber === catalogueNumber)
