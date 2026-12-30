import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, type ReactNode } from 'react'
import { useGraphicsStore } from '../store/graphics-store.ts'
import { usePerformanceStore } from '../store/performance-store.ts'
import { useSettingsStore } from '../store/settings-store.ts'
import { useIsHidden } from '../ui/useIsHidden.ts'
import { watchFrameRate } from './frame-rate.ts'

/** Performance mode draws at most this often. */
export const SLOW_FRAME_MS = 1000 / 30

interface Props {
  children: ReactNode
  camera?: { position: [number, number, number] }
}

/** What every view draws on. It draws only when something changes, and never in a hidden tab. */
export function SceneCanvas({ children, camera }: Props) {
  const isSlow = useSettingsStore((state) => state.performanceMode)
  const wasSuggested = usePerformanceStore((state) => state.wasSuggested)
  const isHidden = useIsHidden()
  return (
    <Canvas
      flat
      frameloop={isHidden ? 'never' : 'demand'}
      dpr={isSlow ? 1 : [1, 2]}
      {...(camera && { camera })}
    >
      {isSlow && <FrameCap />}
      {!isSlow && !wasSuggested && <FrameRateWatch />}
      <ContextWatch />
      <WakeUp isHidden={isHidden} />
      {children}
    </Canvas>
  )
}

/** Draws once when the tab is seen again, as much may have changed since. */
function WakeUp({ isHidden }: { isHidden: boolean }) {
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    if (!isHidden) invalidate()
  }, [isHidden, invalidate])
  return null
}

const suggestPerformanceMode = () => usePerformanceStore.getState().suggest()

/** Suggests performance mode if drawing stays slow. */
function FrameRateWatch() {
  const watch = useMemo(() => watchFrameRate(suggestPerformanceMode), [])
  useFrame(() => {
    const start = performance.now()
    // The browser puts this off for as long as the frame takes, on the graphics card too.
    requestAnimationFrame(() => watch(start, performance.now()))
  })
  return null
}

/** Notices when the browser stops the drawing, and when it lets it go on. */
function ContextWatch() {
  const canvas = useThree((state) => state.gl.domElement)
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => {
    const { lose, restore } = useGraphicsStore.getState()
    const goOn = () => {
      restore()
      invalidate()
    }
    // A new view starts with a new canvas, whatever became of the last one.
    restore()
    canvas.addEventListener('webglcontextlost', lose)
    canvas.addEventListener('webglcontextrestored', goOn)
    // Closing a view gives up its context on purpose, after this.
    return () => {
      canvas.removeEventListener('webglcontextlost', lose)
      canvas.removeEventListener('webglcontextrestored', goOn)
    }
  }, [canvas, invalidate])
  return null
}

/** Holds each request for a frame back until enough time has passed since the last one. */
function FrameCap() {
  const get = useThree((state) => state.get)
  const set = useThree((state) => state.set)
  useEffect(() => {
    const { invalidate } = get()
    const { ask, stop } = capFrames(() => invalidate())
    set({ invalidate: ask })
    return () => {
      stop()
      set({ invalidate })
    }
  }, [get, set])
  return null
}

export function capFrames(draw: () => void) {
  let last = 0
  let timer: ReturnType<typeof setTimeout> | null = null
  return {
    ask: () => {
      if (timer !== null) return
      timer = setTimeout(
        () => {
          timer = null
          last = performance.now()
          draw()
        },
        Math.max(0, last + SLOW_FRAME_MS - performance.now()),
      )
    },
    stop: () => {
      if (timer !== null) clearTimeout(timer)
      timer = null
    },
  }
}
