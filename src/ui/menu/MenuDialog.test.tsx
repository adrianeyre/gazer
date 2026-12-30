import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { labelDensity } from '../../scene/label-density.ts'
import {
  limitCities,
  limitNames,
  limitSatellites,
  limitStars,
  MOST_FAINT_SATELLITES,
} from '../../scene/performance-mode.ts'
import { recallLayers } from '../../store/layer-store.ts'
import { useObserverStore } from '../../store/observer-store.ts'
import { useSelectionStore } from '../../store/selection-store.ts'
import {
  DEFAULT_SETTINGS,
  prefersReducedMotion,
  recallSettings,
  useSettingsStore,
  type Settings,
} from '../../store/settings-store.ts'
import {
  DEFAULT_APPEARANCE,
  recallAppearance,
  useAppearanceStore,
} from '../../store/appearance-store.ts'
import { useTourStore } from '../../store/tour-store.ts'
import { ObjectCard } from '../card/ObjectCard.tsx'
import { MenuDialog } from './MenuDialog.tsx'

const onClose = vi.fn<() => void>()
const onOpen = vi.fn<(page: string) => void>()

beforeEach(() => {
  render(
    <>
      <ObjectCard />
      <MenuDialog onClose={onClose} onOpen={onOpen} />
    </>,
  )
})
afterEach(() => {
  act(() => {
    useSelectionStore.getState().clear()
    useSettingsStore.getState().reset()
    useAppearanceStore.getState().reset()
    useTourStore.setState({ isOpen: false })
  })
  useObserverStore.setState({ place: null })
  localStorage.clear()
  onClose.mockReset()
  onOpen.mockReset()
})

const press = (name: string | RegExp) => userEvent.click(screen.getByRole('checkbox', { name }))
const choose = (name: string) => userEvent.click(screen.getByRole('radio', { name }))
/** What the next visit starts with. */
const remembered = (): Settings => recallSettings()

test('everything in the menu has an entry on the left, which goes to it', async () => {
  const entries = within(screen.getByRole('navigation', { name: 'Sections' }))
  expect(entries.getAllByRole('button').map(({ textContent }) => textContent)).toEqual([
    'What’s overhead',
    'Cameras',
    'Spotted Log',
    'Share this view',
    'Show in the sky',
    'Satellites by group',
    'Look',
    'Units and labels',
    'Comfort',
    'Windows',
    'About this site',
  ])
  await userEvent.click(entries.getByRole('button', { name: 'Satellites by group' }))
  expect(screen.getByRole('heading', { name: 'Satellites by group' })).toHaveFocus()
})

test('units change every value on an open card at once', async () => {
  useObserverStore.setState({
    place: { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 },
  })
  act(() => useSelectionStore.getState().select({ kind: 'body', name: 'Saturn' }))
  const card = screen.getByRole('region', { name: 'Saturn' })
  expect(card).toHaveTextContent(/million km/)
  await choose('Imperial')
  expect(card).toHaveTextContent(/million miles/)
  expect(card).not.toHaveTextContent(/km/)
  expect(remembered().units).toBe('imperial')
})

test('label density changes how many names show', async () => {
  const before = labelDensity()
  await choose('Few')
  expect(labelDensity().aircraft).toBeLessThan(before.aircraft)
  await choose('Many')
  expect(labelDensity().aircraft).toBeGreaterThan(before.aircraft)
  expect(labelDensity().satellites).toBeGreaterThan(before.satellites)
  expect(remembered().labelDensity).toBe('many')
})

test('Kid mode changes the words on an open card at once', async () => {
  act(() => useSelectionStore.getState().select({ kind: 'body', name: 'Saturn' }))
  expect(screen.queryByText('Did you know?')).toBeNull()
  await press('Kid mode')
  expect(screen.getByText('Did you know?')).toBeVisible()
  expect(remembered().kidMode).toBe(true)
})

test('the mode and the theme change every colour at once, and are remembered', async () => {
  const { dataset } = document.documentElement
  expect(screen.getByRole('radio', { name: 'System' })).toBeChecked()
  expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(4)
  await choose('Light')
  expect(dataset).toMatchObject({ mode: 'light', theme: 'midnight' })
  await choose('Aurora')
  expect(dataset).toMatchObject({ mode: 'light', theme: 'aurora' })
  expect(recallAppearance()).toEqual({ mode: 'light', theme: 'aurora', isRed: false })
  // The red night theme goes over both, and gives them back.
  await press('Red night theme')
  expect(dataset).toMatchObject({ mode: 'dark', theme: 'red' })
  expect(screen.getByText(/Switch off the red night theme/)).toBeVisible()
  await press('Red night theme')
  expect(dataset).toMatchObject({ mode: 'light', theme: 'aurora' })
})

test('the red night theme', async () => {
  await press('Red night theme')
  expect(useAppearanceStore.getState().isRed).toBe(true)
  await press('Red night theme')
  expect(useAppearanceStore.getState().isRed).toBe(false)
})

test('reduced motion', async () => {
  expect(prefersReducedMotion()).toBe(false)
  await press('Reduced motion')
  expect(prefersReducedMotion()).toBe(true)
  expect(remembered().reducedMotion).toBe(true)
})

test('performance mode draws fewer faint things, but all the bright ones', async () => {
  const all = Array.from({ length: 1000 }, (_, index) => ({
    catalogueNumber: index,
    isBright: index % 10 === 0,
  }))
  expect(all.filter(limitSatellites(null))).toHaveLength(1000)
  expect(limitStars(6.5)).toBe(6.5)
  const computer = { width: 1280, height: 800 }
  const phone = { width: 390, height: 844 }
  expect(limitCities(computer)).toBe(150)
  expect(limitCities(phone)).toBeLessThan(60)
  expect(limitNames(45)).toBe(45)
  await press('Performance mode')
  const drawn = all.filter(limitSatellites(999))
  expect(drawn.filter(({ isBright }) => isBright)).toHaveLength(100)
  expect(drawn.filter(({ isBright }) => !isBright)).toHaveLength(MOST_FAINT_SATELLITES + 1)
  // Whatever is picked out never disappears.
  expect(drawn.at(-1)?.catalogueNumber).toBe(999)
  expect(limitStars(6.5)).toBeLessThan(6.5)
  expect(limitCities(computer)).toBeLessThan(40)
  expect(limitNames(45)).toBeLessThan(45)
  expect(limitNames(15)).toBe(15)
  // By day, even fewer show.
  expect(limitStars(-2)).toBe(-2)
  expect(remembered().performanceMode).toBe(true)
})

test('all of them can be reset together', async () => {
  await choose('Imperial')
  await choose('Few')
  await choose('Light')
  await choose('Mars')
  await press('Grid')
  for (const name of ['Kid mode', 'Red night theme', 'Reduced motion', 'Performance mode']) {
    await press(name)
  }
  await userEvent.click(screen.getByRole('button', { name: 'Reset all settings' }))
  expect(useSettingsStore.getState()).toMatchObject(DEFAULT_SETTINGS)
  expect(recallLayers().grid).toBe(false)
  expect(recallAppearance()).toEqual(DEFAULT_APPEARANCE)
  expect(useAppearanceStore.getState()).toMatchObject(DEFAULT_APPEARANCE)
  expect(remembered()).toEqual(DEFAULT_SETTINGS)
  expect(screen.getByText('The settings are back to how they started.')).toBeVisible()
})

test('the tour can be seen again', async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Show the tour again' }))
  expect(onClose).toHaveBeenCalled()
  expect(useTourStore.getState().isOpen).toBe(true)
})

test.each([
  ['What’s overhead', 'list'],
  ['Spotted Log', 'log'],
  ['Share this view', 'share'],
  ['About Gazer', 'about'],
  ['Credits and licences', 'credits'],
])('%s can be reached from here', async (name, page) => {
  await userEvent.click(screen.getByRole('button', { name }))
  expect(onClose).toHaveBeenCalled()
  expect(onOpen).toHaveBeenCalledWith(page)
})

test.each(['{', '7', 'null', '{"units":"leagues","kidMode":"yes"}'])(
  'settings that make no sense are left out: %s',
  (kept) => {
    localStorage.setItem('gazer:settings', kept)
    expect(recallSettings()).toEqual(DEFAULT_SETTINGS)
  },
)
