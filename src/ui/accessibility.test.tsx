import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { updateTracks } from '../data/aircraft/aircraft-track.ts'
import { makeAircraft } from '../data/aircraft/aircraft.fixture.ts'
import { useAircraftStore } from '../store/aircraft-store.ts'
import { useCameraStore } from '../store/camera-store.ts'
import { useClockStore } from '../store/clock-store.ts'
import { cityLandmark, useCityStore } from '../store/city-store.ts'
import { useLandmarkStore } from '../store/landmark-store.ts'
import { useObserverStore } from '../store/observer-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { AboutDialog } from './about/AboutDialog.tsx'
import CreditsDialog from './about/CreditsDialog.tsx'
import { AircraftStatus } from './AircraftStatus.tsx'
import { CamerasDialog } from './cameras/CamerasDialog.tsx'
import { CameraWindow } from './cameras/CameraWindow.tsx'
import { ObjectCard } from './card/ObjectCard.tsx'
import { ChangelogDialog } from './footer/ChangelogDialog.tsx'
import { Footer } from './footer/Footer.tsx'
import { PolicyDialog } from './footer/PolicyDialog.tsx'
import { GraphicsMessage } from './GraphicsMessage.tsx'
import { MenuControl } from './menu/MenuControl.tsx'
import { SkyListDialog } from './list/SkyListDialog.tsx'
import { PassControl } from './passes/PassControl.tsx'
import { PlaceDialog } from './place/PlaceDialog.tsx'
import { SearchControl } from './search/SearchControl.tsx'
import { MenuDialog } from './menu/MenuDialog.tsx'
import { ShareDialog } from './share/ShareDialog.tsx'
import { SpottedDialog } from './spotted/SpottedDialog.tsx'
import { CityCard } from './landmarks/CityCard.tsx'
import LandmarkListDialog from './landmarks/LandmarkListDialog.tsx'
import { TimeControl } from './TimeControl.tsx'
import { ViewSwitcher } from './ViewSwitcher.tsx'

const NOW = new Date('2026-12-29T18:00:00Z').getTime()
const close = () => {}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch')))
  useClockStore.getState().returnToLive()
  useObserverStore
    .getState()
    .choosePlace({ name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 })
  useAircraftStore.setState({
    answeredAt: NOW,
    answeredRange: 'sky',
    tracks: updateTracks(new Map(), [makeAircraft({ latitude: 51.6 })], NOW),
  })
})
afterEach(() => {
  act(() => {
    useSelectionStore.getState().clear()
    useCameraStore.getState().close()
  })
  useObserverStore.getState().forgetPlace()
  useAircraftStore.setState(useAircraftStore.getInitialState())
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** What axe finds wrong. It cannot see colours here, so `theme.test.ts` and `e2e` check those. */
async function findProblems(): Promise<string[]> {
  const { violations } = await axe.run(document.body, {
    rules: {
      'color-contrast': { enabled: false },
      // These are parts of a page, and not a whole one.
      region: { enabled: false },
    },
  })
  return violations.flatMap(({ id, nodes }) => nodes.map(({ html }) => `${id}: ${html}`))
}

test.each([
  ['the list of what is overhead', <SkyListDialog key="1" onClose={close} />],
  ['the menu on its own', <MenuDialog key="1" onClose={close} onOpen={close} />],
  ['the About page', <AboutDialog key="1" onClose={close} />],
  ['the footer', <Footer key="1" />],
  ['the changelog', <ChangelogDialog key="1" onClose={close} />],
  ['the privacy policy', <PolicyDialog key="1" name="privacy" onClose={close} />],
  ['the terms', <PolicyDialog key="1" name="terms" onClose={close} />],
  ['the cookie policy', <PolicyDialog key="1" name="cookies" onClose={close} />],
  ['the accessibility statement', <PolicyDialog key="1" name="accessibility" onClose={close} />],
  ['the credits', <CreditsDialog key="1" onClose={close} />],
  ['the list of Landmarks', <LandmarkListDialog key="1" />],
  ['the list of cameras', <CamerasDialog key="1" onClose={close} />],
  ['choosing a place', <PlaceDialog key="1" onClose={close} />],
  ['sharing', <ShareDialog key="1" onClose={close} />],
  ['the Spotted Log', <SpottedDialog key="1" onClose={close} />],
  ['the switch between views', <ViewSwitcher key="1" />],
  ['a browser that cannot draw', <GraphicsMessage key="1" status="missing" />],
  ['a picture that has stopped', <GraphicsMessage key="1" status="lost" />],
])('%s has no accessibility problems', async (_, element) => {
  render(element)
  expect(await findProblems()).toEqual([])
})

test.each([
  ['the menu', <MenuControl key="1" />, 'Menu'],
  ['the status', <AircraftStatus key="1" />, /^Status/],
  ['the time', <TimeControl key="1" />, /^Change time/],
  ['the search', <SearchControl key="1" />, 'Search'],
  ['the Visible Passes', <PassControl key="1" />, 'Visible Passes'],
])('%s has no accessibility problems once open', async (_, element, button) => {
  render(element)
  await userEvent.click(screen.getByRole('button', { name: button }))
  expect(await findProblems()).toEqual([])
})

test.each([
  { kind: 'body', name: 'Saturn' } as const,
  { kind: 'aircraft', id: 'abc123', name: 'BAW123' } as const,
  { kind: 'constellation', id: 'Ori' } as const,
])('the card of $kind has no accessibility problems', async (object) => {
  render(<ObjectCard />)
  act(() => useSelectionStore.getState().select(object))
  expect(await findProblems()).toEqual([])
})

test('the card of a City has no accessibility problems', async () => {
  const city = {
    id: 2988507,
    name: 'Paris',
    otherNames: [],
    region: 'Île-de-France',
    country: 'France',
    land: 'FR',
    population: 2_138_551,
    timeZone: 'Europe/Paris',
    isCapital: true,
    latitude: 48.85,
    longitude: 2.35,
    heightKm: 0.042,
  }
  useCityStore.setState({ byId: new Map([[city.id, city]]) })
  render(<CityCard />)
  act(() => useLandmarkStore.getState().pick(cityLandmark(city)))
  expect(screen.getByRole('region', { name: 'Paris' })).toBeVisible()
  expect(await findProblems()).toEqual([])
  act(() => useLandmarkStore.getState().clear())
})

test.each(['iss', 'goes-19'] as const)(
  'the camera %s has no accessibility problems',
  async (camera) => {
    render(<CameraWindow />)
    act(() => useCameraStore.getState().show(camera))
    expect(await findProblems()).toEqual([])
  },
)
