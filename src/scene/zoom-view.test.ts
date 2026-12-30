import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useDetailStore } from '../store/detail-store.ts'
import { HIGHEST_ALTITUDE, useGlobeStore } from '../store/globe-store.ts'
import { useLookStore } from '../store/look-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { FURTHEST_DISTANCE, useSolarStore } from '../store/solar-store.ts'
import { useViewStore } from '../store/view-store.ts'
import { WIDEST_FIELD_OF_VIEW } from './look-direction.ts'
import { openObject } from './open-object.ts'
import { canZoomOut, zoomView } from './zoom-view.ts'

const GREENWICH = { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }
const view = () => useViewStore.getState().view
const wait = (ms: number) => void vi.setSystemTime(Date.now() + ms)

let now = Date.parse('2026-12-29T19:30:00Z')
beforeEach(() => {
  now += 600_000
  vi.useFakeTimers({ now, toFake: ['Date'] })
  useObserverStore.getState().choosePlace(GREENWICH)
  useLookStore.setState(useLookStore.getInitialState())
  useGlobeStore.setState(useGlobeStore.getInitialState())
  useSolarStore.setState(useSolarStore.getInitialState())
  useDetailStore.setState(useDetailStore.getInitialState())
  useViewStore.getState().choose('sky')
})
afterEach(() => {
  useSelectionStore.getState().clear()
  useObserverStore.getState().forgetPlace()
  useViewStore.getState().choose('sky')
  vi.useRealTimers()
})

/** One long scroll, in small steps, without a pause. */
function scroll(times: number, steps = 60) {
  for (let step = 0; step < steps; step += 1) {
    zoomView(times)
    wait(16)
  }
}

/** Ends whatever flight it is on, as the frames would. */
function arrive() {
  const { flight } = useDetailStore.getState()
  if (flight) useDetailStore.getState().move({ look: flight.to, flight: null })
  useSolarStore.getState().move({ flight: null })
}

describe('zooming out', () => {
  test('goes from the sky to the globe and on to the planets, one scroll at a time', () => {
    scroll(0.9)
    expect(view()).toBe('globe')
    // However long that scroll goes on.
    scroll(0.9, 300)
    expect(view()).toBe('globe')
    expect(useGlobeStore.getState().look.altitude).toBeCloseTo(HIGHEST_ALTITUDE)
    wait(2000)
    scroll(0.9)
    expect(view()).toBe('solar')
    arrive()
    wait(2000)
    scroll(0.9)
    expect(view()).toBe('solar')
  })

  test('a nudge at the end of a view does not leave it', () => {
    useLookStore.getState().widenTo(WIDEST_FIELD_OF_VIEW)
    zoomView(0.9)
    wait(2000)
    zoomView(0.9)
    expect(view()).toBe('sky')
    // A button has no nudges.
    zoomView(0.66, true)
    expect(view()).toBe('globe')
  })

  test.each(['Saturn', 'Moon', 'Sun'] as const)('from %s goes back to all the planets', (name) => {
    openObject({ kind: 'body', name })
    arrive()
    scroll(0.9)
    expect(view()).toBe('solar')
    expect(useSelectionStore.getState().selected).toBeNull()
    // It starts from that body and flies back until every orbit shows.
    expect(useSolarStore.getState()).toMatchObject({ focus: 'Sun', flight: { to: 20 } })
  })

  test.each([
    { kind: 'satellite', catalogueNumber: 25_544 },
    { kind: 'aircraft', id: 'abc123', name: 'BAW123' },
  ] as const)('from %j goes back to where it was picked out', (object) => {
    useViewStore.getState().choose('globe')
    openObject(object)
    arrive()
    expect(view()).toBe('detail')
    scroll(0.9)
    expect(view()).toBe('globe')
  })
})

describe('zooming in', () => {
  test('goes from the planets to a close look at the one in the middle', () => {
    useViewStore.getState().choose('solar')
    useSolarStore.setState({ focus: 'Mars' })
    scroll(1.2, 80)
    expect(view()).toBe('detail')
    expect(useDetailStore.getState().object).toEqual({ kind: 'body', name: 'Mars' })
  })

  test('goes from the Earth to the globe and down to the sky', () => {
    useViewStore.getState().choose('solar')
    useSolarStore.setState({ focus: 'Earth' })
    scroll(1.2, 80)
    expect(view()).toBe('globe')
    wait(2000)
    scroll(1.2, 80)
    expect(view()).toBe('sky')
  })
})

test('only the planets have an end outwards', () => {
  expect(canZoomOut('solar', FURTHEST_DISTANCE)).toBe(false)
  expect(canZoomOut('solar', 20)).toBe(true)
  expect(canZoomOut('globe', 20)).toBe(true)
})
