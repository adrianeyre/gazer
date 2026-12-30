import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useSettingsStore } from '../store/settings-store.ts'
import { SceneCanvas } from './SceneCanvas.tsx'

const invalidate = vi.hoisted(() => vi.fn<() => void>())
vi.mock('@react-three/fiber', () => {
  const canvas = document.createElement('canvas')
  const state = { invalidate, gl: { domElement: canvas }, get: () => state, set: () => {} }
  return {
    Canvas: ({
      frameloop,
      dpr,
      children,
    }: {
      [key: string]: unknown
      children: React.ReactNode
    }) => (
      <div data-testid="canvas" data-loop={frameloop} data-dpr={String(dpr)}>
        {children}
      </div>
    ),
    useThree: (select: (all: typeof state) => unknown) => select(state),
    useFrame: () => {},
  }
})

afterEach(() => {
  act(() => useSettingsStore.getState().reset())
  vi.restoreAllMocks()
})

function hide(isHidden: boolean) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(isHidden ? 'hidden' : 'visible')
  act(() => void document.dispatchEvent(new Event('visibilitychange')))
}

test('drawing stops in a hidden tab, and catches up when it is seen again', () => {
  render(<SceneCanvas>{null}</SceneCanvas>)
  const canvas = screen.getByTestId('canvas')
  expect(canvas).toHaveAttribute('data-loop', 'demand')
  hide(true)
  expect(canvas).toHaveAttribute('data-loop', 'never')
  invalidate.mockClear()
  hide(false)
  expect(canvas).toHaveAttribute('data-loop', 'demand')
  expect(invalidate).toHaveBeenCalled()
})

test('performance mode draws fewer dots', () => {
  render(<SceneCanvas>{null}</SceneCanvas>)
  expect(screen.getByTestId('canvas')).toHaveAttribute('data-dpr', '1,2')
  act(() => useSettingsStore.getState().change({ performanceMode: true }))
  expect(screen.getByTestId('canvas')).toHaveAttribute('data-dpr', '1')
})
