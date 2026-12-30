import WebGL from 'three/addons/capabilities/WebGL.js'
import { create } from 'zustand'

/** `missing` is a browser that cannot draw at all. `lost` is one that could, until it was stopped. */
export type GraphicsStatus = 'working' | 'missing' | 'lost'

interface GraphicsStore {
  status: GraphicsStatus
  /** Goes up with each fresh start, so that the view is built again. */
  attempt: number
  /** Whether the browser can draw. It asks for a WebGL context, so call it only when that matters. */
  check: () => void
  lose: () => void
  /** The browser gave drawing back, or a new view has started. */
  restore: () => void
  /** Starts the view afresh, if the browser lets it. */
  tryAgain: () => void
}

const isAvailable = () => WebGL.isWebGL2Available()

/** Whether the browser is letting Gazer draw. */
export const useGraphicsStore = create<GraphicsStore>()((set) => ({
  status: 'working',
  attempt: 0,
  check: () => set({ status: isAvailable() ? 'working' : 'missing' }),
  lose: () => set({ status: 'lost' }),
  restore: () => set({ status: 'working' }),
  tryAgain: () => {
    if (!isAvailable()) return
    set(({ attempt }) => ({ status: 'working', attempt: attempt + 1 }))
  },
}))
