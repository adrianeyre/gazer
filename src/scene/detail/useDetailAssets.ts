import { useEffect, useState } from 'react'
import {
  Material,
  Mesh,
  NoColorSpace,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  type Object3D,
} from 'three'
import type { SolarBody } from '../../astro/orbits.ts'
import RINGS_URL from '../../data/detail/saturn-rings.webp'
import { useDetailStore } from '../../store/detail-store.ts'
import { overlayUrls, surfaceUrls, type Tier } from './detail-files.ts'
import type { SatelliteModel } from './satellite-models.ts'

/** The pictures of a globe. Any may be missing, while it loads or if it cannot be. */
export interface GlobePictures {
  surface: Texture | null
  relief: Texture | null
  clouds: Texture | null
  night: Texture | null
  rings: Texture | null
}

export interface DetailAssets extends GlobePictures {
  model: Object3D | null
  /** `failed` once something that matters could not be loaded. A simple version is drawn instead. */
  status: 'loading' | 'ready' | 'failed'
}

const NONE: DetailAssets = {
  surface: null,
  relief: null,
  clouds: null,
  night: null,
  rings: null,
  model: null,
  status: 'loading',
}

/**
 * Loads what the Object Detail View shows when it opens, and lets go of it when it closes. `globe` is
 * the Sun, the Moon or a planet, or for a satellite, the Earth below it.
 */
export function useDetailAssets(
  globe: SolarBody,
  satellite: SatelliteModel | null,
  tier: Tier,
): DetailAssets {
  const [assets, setAssets] = useState(NONE)

  useEffect(() => {
    let isClosed = false
    const releases: (() => void)[] = []
    /** Shows something that has loaded, unless the view closed while it was on its way. */
    function keep(part: Partial<DetailAssets>, release: () => void) {
      if (isClosed) {
        release()
        return
      }
      releases.push(release)
      setAssets((before) => ({ ...before, ...part }))
    }

    async function loadTexture(url: string, name: keyof GlobePictures) {
      const texture = await new TextureLoader().loadAsync(url)
      // These two are measurements, and not colours.
      const isColour = name !== 'relief' && name !== 'clouds'
      texture.colorSpace = isColour ? SRGBColorSpace : NoColorSpace
      texture.anisotropy = 8
      keep({ [name]: texture }, () => texture.dispose())
    }

    async function loadSatellite(model: SatelliteModel) {
      const { loadModel } = await import('./load-model.ts')
      const loaded = await loadModel(model, tier === 'large')
      keep({ model: loaded }, () => releaseModel(loaded))
    }

    /** The sharper pictures. A large one holds up the page for a moment, so wait for a still view. */
    async function sharpen(best: string | null) {
      await arrival()
      if (isClosed) return
      const { relief, clouds, night } = overlayUrls(globe, tier)
      await Promise.allSettled([
        night && loadTexture(night, 'night'),
        clouds && loadTexture(clouds, 'clouds'),
        relief && loadTexture(relief, 'relief'),
        best && loadTexture(best, 'surface'),
      ])
    }

    const { first, best } = surfaceUrls(globe, tier)
    const surface = loadTexture(first, 'surface')
    const parts = satellite ? [loadSatellite(satellite)] : [surface]
    if (globe === 'Saturn') parts.push(loadTexture(RINGS_URL, 'rings'))
    // Whatever else is missing, a satellite can still be seen.
    void Promise.allSettled([surface]).then(() => sharpen(best))
    void Promise.allSettled(parts).then((results) => {
      if (isClosed) return
      const hasFailed = results.some(({ status }) => status === 'rejected')
      setAssets((before) => ({ ...before, status: hasFailed ? 'failed' : 'ready' }))
    })

    return () => {
      isClosed = true
      releases.forEach((release) => release())
      setAssets(NONE)
    }
  }, [globe, satellite, tier])

  return assets
}

/** Waits until the camera has stopped flying. */
async function arrival(): Promise<void> {
  if (!useDetailStore.getState().flight) return
  await new Promise<void>((resolve) => {
    const stop = useDetailStore.subscribe(({ flight }) => {
      if (flight) return
      stop()
      resolve()
    })
  })
}

/** Lets go of everything in a model that the graphics card, or the browser, holds. */
export function releaseModel(model: Object3D) {
  model.traverse((part) => {
    if (!(part instanceof Mesh)) return
    part.geometry.dispose()
    const materials: unknown[] = Array.isArray(part.material) ? part.material : [part.material]
    for (const material of materials) {
      if (!(material instanceof Material)) continue
      for (const value of Object.values(material)) {
        if (!(value instanceof Texture)) continue
        value.dispose()
        if (value.image instanceof ImageBitmap) value.image.close()
      }
      material.dispose()
    }
  })
}
