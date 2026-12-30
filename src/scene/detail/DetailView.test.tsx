import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAimStore } from '../../store/aim-store.ts'
import { useDetailStore } from '../../store/detail-store.ts'
import { useGlobeStore } from '../../store/globe-store.ts'
import { useLookStore } from '../../store/look-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import { useSettingsStore } from '../../store/settings-store.ts'
import { useViewStore, type MainView } from '../../store/view-store.ts'
import { BackButton } from '../../ui/BackButton.tsx'
import { FACTS } from '../../text/facts.ts'
import { ObjectCard } from '../../ui/card/ObjectCard.tsx'
import { showObject } from '../../ui/search/show-object.ts'
import type { SkyObject } from '../sky-object.ts'
import { moveDetail } from './DetailMover.tsx'

const NOW = Date.parse('2026-12-29T18:00:00Z')
const JUPITER = { kind: 'body', name: 'Jupiter' } as const

beforeEach(() => void vi.useFakeTimers({ now: NOW, toFake: ['Date'] }))
afterEach(() => {
  act(() => {
    useSelectionStore.getState().clear()
    useViewStore.getState().choose('sky')
    useDetailStore.setState(useDetailStore.getInitialState())
    useSettingsStore.getState().reset()
  })
  vi.useRealTimers()
})

function App() {
  const view = useViewStore((state) => state.view)
  return (
    <>
      {view === 'detail' && <BackButton />}
      <ObjectCard />
    </>
  )
}

const open = (object: SkyObject) => act(() => useSelectionStore.getState().select(object))

describe('flying to something', () => {
  test.each([
    [{ kind: 'body', name: 'Sun' }, 'Fly to the Sun'],
    [{ kind: 'body', name: 'Moon' }, 'Fly to the Moon'],
    [JUPITER, 'Fly to Jupiter'],
    [{ kind: 'earth' }, 'Fly to Earth'],
    [{ kind: 'satellite', catalogueNumber: 25_544 }, 'Fly to the ISS'],
    [{ kind: 'satellite', catalogueNumber: 48_274 }, 'Fly to this satellite'],
    [{ kind: 'aircraft', id: 'abc123', name: 'BAW123' }, 'Fly to BAW123'],
  ] as const)('one press on its card is enough: %j', async (object, name) => {
    render(<App />)
    open(object)
    await userEvent.click(screen.getByRole('button', { name }))
    expect(useViewStore.getState().view).toBe('detail')
    expect(useDetailStore.getState().object).toEqual(object)
    // There is nowhere further to fly.
    expect(screen.queryByRole('button', { name })).toBeNull()
  })

  test('nothing else has the button', () => {
    render(<App />)
    open({ kind: 'star', star: 0 })
    expect(screen.queryByRole('button', { name: /^Fly to/ })).toBeNull()
  })

  test('the camera closes in on the way', async () => {
    render(<App />)
    open(JUPITER)
    await userEvent.click(screen.getByRole('button', { name: 'Fly to Jupiter' }))
    const { flight, look } = useDetailStore.getState()
    expect(look.distance).toBeGreaterThan(100)
    vi.setSystemTime(NOW + 1000)
    expect(moveDetail(false)).toBe(true)
    expect(useDetailStore.getState().look.distance).toBeLessThan(look.distance)
    vi.setSystemTime(NOW + 10_000)
    expect(moveDetail(false)).toBe(false)
    expect(useDetailStore.getState().look).toEqual(flight?.to)
  })

  test('with reduced motion it is there at once', async () => {
    render(<App />)
    open(JUPITER)
    await userEvent.click(screen.getByRole('button', { name: 'Fly to Jupiter' }))
    const to = useDetailStore.getState().flight?.to
    expect(moveDetail(true)).toBe(false)
    expect(useDetailStore.getState()).toMatchObject({ look: to, flight: null })
  })
})

describe('going back', () => {
  test.each([
    ['sky', 'Back to the sky'],
    ['globe', 'Back to the globe'],
    ['solar', 'Back to the planets'],
  ] as const satisfies readonly (readonly [MainView, string])[])(
    'returns to the %s view, as it was',
    async (view, name) => {
      render(<App />)
      act(() => {
        useViewStore.getState().choose(view)
        useLookStore.getState().pointAt({ azimuth: 123, elevation: 45 })
        useGlobeStore.getState().lookAt({ latitude: 10, longitude: 20, altitude: 3 })
      })
      open(JUPITER)
      await userEvent.click(screen.getByRole('button', { name: 'Fly to Jupiter' }))
      await userEvent.click(screen.getByRole('button', { name }))
      expect(useViewStore.getState()).toMatchObject({ view, isBack: true })
      expect(useLookStore.getState().direction).toEqual({ azimuth: 123, elevation: 45 })
      expect(useGlobeStore.getState().look).toMatchObject({ latitude: 10, longitude: 20 })
      expect(screen.getByRole('region', { name: 'Jupiter' })).toBeVisible()
    },
  )

  test('stops anything that would have moved the view meanwhile', async () => {
    render(<App />)
    act(() => useAimStore.getState().turnTo({ azimuth: 10, elevation: 10 }))
    open(JUPITER)
    await userEvent.click(screen.getByRole('button', { name: 'Fly to Jupiter' }))
    expect(useAimStore.getState().aim).toBeNull()
  })

  test('the keyboard stays where it is needed', async () => {
    const user = userEvent.setup()
    render(<App />)
    open(JUPITER)
    screen.getByRole('button', { name: 'Fly to Jupiter' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Back to the sky' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Fly to Jupiter' })).toHaveFocus()
  })

  test('showing something else leaves too', () => {
    act(() => useViewStore.getState().openDetail())
    act(() => showObject({ kind: 'star', star: 0 }))
    expect(useViewStore.getState().view).toBe('sky')
  })
})

test('the card shows all three facts, the size, the distance and how bright it is', () => {
  render(<App />)
  open(JUPITER)
  act(() => useViewStore.getState().openDetail())
  const card = screen.getByRole('region', { name: 'Jupiter' })
  const facts = within(card).getByRole('region', { name: 'Did you know?' })
  expect(
    within(facts)
      .getAllByRole('listitem')
      .map((item) => item.textContent),
  ).toEqual(FACTS.Jupiter.map(({ standard }) => standard))
  for (const label of ['Size', 'Distance', 'Magnitude']) {
    expect(within(card).getByText(label)).toBeVisible()
  }
})
