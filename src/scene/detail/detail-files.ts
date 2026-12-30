import type { SolarBody } from '../../astro/orbits.ts'
import { isSavingData } from '../../data/device-saving.ts'
import EARTH_4K from '../../data/detail/earth-4k.webp'
import EARTH_8K from '../../data/detail/earth-8k.webp'
import EARTH_CLOUDS from '../../data/detail/earth-clouds.webp'
import EARTH_NIGHT_4K from '../../data/detail/earth-night-4k.webp'
import JUPITER_2K from '../../data/detail/jupiter-2k.webp'
import JUPITER_4K from '../../data/detail/jupiter-4k.webp'
import MARS_2K from '../../data/detail/mars-2k.webp'
import MARS_4K from '../../data/detail/mars-4k.webp'
import MARS_8K from '../../data/detail/mars-8k.webp'
import MARS_RELIEF from '../../data/detail/mars-relief.webp'
import MERCURY_2K from '../../data/detail/mercury-2k.webp'
import MERCURY_4K from '../../data/detail/mercury-4k.webp'
import MERCURY_8K from '../../data/detail/mercury-8k.webp'
import MERCURY_RELIEF from '../../data/detail/mercury-relief.webp'
import MOON_2K from '../../data/detail/moon-2k.webp'
import MOON_4K from '../../data/detail/moon-4k.webp'
import MOON_8K from '../../data/detail/moon-8k.webp'
import MOON_RELIEF from '../../data/detail/moon-relief.webp'
import NEPTUNE_2K from '../../data/detail/neptune-2k.webp'
import SATURN_2K from '../../data/detail/saturn-2k.webp'
import SATURN_4K from '../../data/detail/saturn-4k.webp'
import SUN_2K from '../../data/detail/sun-2k.webp'
import SUN_4K from '../../data/detail/sun-4k.webp'
import URANUS_2K from '../../data/detail/uranus-2k.webp'
import VENUS_2K from '../../data/detail/venus-2k.webp'
import VENUS_4K from '../../data/detail/venus-4k.webp'
import EARTH_2K from '../../data/earth/earth-day.webp'
import EARTH_NIGHT_2K from '../../data/earth/earth-night.webp'

/** How much a device can take. */
export type Tier = 'small' | 'medium' | 'large'

interface Pictures {
  /** 2048 pixels wide. */
  small: string
  /** 4096 pixels wide, where there is anything that sharp to be had. */
  medium?: string
  /** 8192 pixels wide. */
  large?: string
  /** Which way the ground leans, for shadows along the edge of the day. `convert-relief.py` makes it. */
  relief?: string
}

const TEXTURES: Record<SolarBody, Pictures> = {
  Sun: { small: SUN_2K, medium: SUN_4K },
  Mercury: { small: MERCURY_2K, medium: MERCURY_4K, large: MERCURY_8K, relief: MERCURY_RELIEF },
  Venus: { small: VENUS_2K, medium: VENUS_4K },
  Earth: { small: EARTH_2K, medium: EARTH_4K, large: EARTH_8K },
  Moon: { small: MOON_2K, medium: MOON_4K, large: MOON_8K, relief: MOON_RELIEF },
  Mars: { small: MARS_2K, medium: MARS_4K, large: MARS_8K, relief: MARS_RELIEF },
  Jupiter: { small: JUPITER_2K, medium: JUPITER_4K },
  Saturn: { small: SATURN_2K, medium: SATURN_4K },
  Uranus: { small: URANUS_2K },
  Neptune: { small: NEPTUNE_2K },
}

/** The small picture, which shows first, and the sharpest that a device can take, if it is another. */
export function surfaceUrls(name: SolarBody, tier: Tier): { first: string; best: string | null } {
  const { small, medium, large } = TEXTURES[name]
  const best = tier === 'small' ? small : (((tier === 'large' && large) || medium) ?? small)
  return { first: small, best: best === small ? null : best }
}

/** What goes over the surface. A small device goes without the relief. */
export function overlayUrls(name: SolarBody, tier: Tier) {
  const isEarth = name === 'Earth'
  return {
    relief: tier === 'small' ? null : (TEXTURES[name].relief ?? null),
    clouds: isEarth && tier !== 'small' ? EARTH_CLOUDS : null,
    night: isEarth ? (tier === 'small' ? EARTH_NIGHT_2K : EARTH_NIGHT_4K) : null,
  }
}

export interface Device {
  /** The widest texture its graphics card takes, in pixels. */
  maxTextureSize: number
  /** In gigabytes, if the browser says. It never says more than 8. */
  memory: number | undefined
  /** Whether its main pointer is a mouse or a trackpad, and not a finger. */
  hasMouse: boolean
  /** Whether someone has asked it to download less, or to do less. */
  isSaving: boolean
}

/**
 * Chooses how sharp the pictures are. In memory, one of 4096 pixels takes about 45 MB, and one of 8192
 * about 180 MB.
 */
export function chooseTier({ maxTextureSize, memory, hasMouse, isSaving }: Device): Tier {
  if (isSaving || maxTextureSize < 4096 || (memory !== undefined && memory < 4)) return 'small'
  // Where the browser does not say, a computer has enough memory, and a phone may not.
  const hasPlenty = memory === undefined || memory >= 8
  return hasMouse && hasPlenty && maxTextureSize >= 8192 ? 'large' : 'medium'
}

export function readDevice(maxTextureSize: number, isPerformanceMode: boolean): Device {
  // Not every browser has this, and TypeScript does not know of it.
  const { deviceMemory } = navigator as Navigator & { deviceMemory?: number }
  return {
    maxTextureSize,
    memory: deviceMemory,
    hasMouse: window.matchMedia('(pointer: fine)').matches,
    isSaving: isPerformanceMode || isSavingData(),
  }
}
