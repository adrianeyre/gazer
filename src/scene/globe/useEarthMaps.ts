import { useEffect, useState } from 'react'
import { SRGBColorSpace, TextureLoader, type Texture } from 'three'
import COASTLINES_URL from '../../data/earth/coastlines.bin?url'
import { unpackCoastlines, type Coastline } from '../../data/earth/coastline-format.ts'
import DAY_URL from '../../data/earth/earth-day.webp'
import NIGHT_URL from '../../data/earth/earth-night.webp'

export interface EarthMaps {
  day: Texture | null
  night: Texture | null
  coastlines: readonly Coastline[]
  /** Whether any of them could not be loaded. */
  hasFailed: boolean
}

const NONE: EarthMaps = { day: null, night: null, coastlines: [], hasFailed: false }
const TIMEOUT_MS = 30_000

/** Loads the maps of the Earth when the Globe View opens, and lets go of them when it closes. */
export function useEarthMaps(): EarthMaps {
  const [maps, setMaps] = useState(NONE)

  useEffect(() => {
    let isClosed = false
    const loaded: Texture[] = []
    const show = (part: Partial<EarthMaps>) => {
      if (!isClosed) setMaps((before) => ({ ...before, ...part }))
    }
    const fail = () => show({ hasFailed: true })

    async function loadTexture(url: string, name: 'day' | 'night') {
      const texture = await new TextureLoader().loadAsync(url)
      // It may have closed while this was on its way.
      if (isClosed) {
        texture.dispose()
        return
      }
      texture.colorSpace = SRGBColorSpace
      texture.anisotropy = 8
      loaded.push(texture)
      show({ [name]: texture })
    }

    loadTexture(DAY_URL, 'day').catch(fail)
    loadTexture(NIGHT_URL, 'night').catch(fail)
    loadCoastlines().then((coastlines) => show({ coastlines }), fail)
    return () => {
      isClosed = true
      for (const texture of loaded) texture.dispose()
      setMaps(NONE)
    }
  }, [])

  return maps
}

async function loadCoastlines(): Promise<Coastline[]> {
  const response = await fetch(COASTLINES_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (!response.ok) throw new Error(`The coastlines gave HTTP ${response.status}`)
  return unpackCoastlines(await response.arrayBuffer())
}
