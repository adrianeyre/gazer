import { render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { useObserverStore } from '../store/observer-store.ts'
import { useShareStore } from '../store/share-store.ts'
import { text } from '../text/text.ts'
import { AboutDialog } from '../ui/about/AboutDialog.tsx'
import { PolicyDialog } from '../ui/footer/PolicyDialog.tsx'
import { openShared } from '../ui/share/open-shared.ts'

// The public site, until it has permission for planes.
vi.mock('../data/features.ts', () => ({ HAS_PLANES: false, HAS_ROUTES: false }))

const close = () => {}

afterEach(() => {
  useObserverStore.setState({ place: null })
  useShareStore.getState().say(null)
})

test('the privacy page says that nothing is sent to find planes', () => {
  render(<PolicyDialog name="privacy" onClose={close} />)
  const page = screen.getByRole('dialog', { name: 'Privacy Policy' })
  expect(page).toHaveTextContent(/exact location never leaves your device/)
  expect(page).not.toHaveTextContent(/It is sent your Grid Square|It is sent the plane’s callsign/)
  const [, avioAdsb, , adsbdb] = within(page).getAllByRole('listitem')
  expect(avioAdsb).toHaveTextContent(/^AvioADSB.*it is sent nothing\.$/)
  expect(adsbdb).toHaveTextContent(/^adsbdb.*it is sent nothing\.$/)
})

test('nothing else mentions planes as if they were there', () => {
  render(<AboutDialog onClose={close} />)
  expect(screen.getByRole('dialog')).not.toHaveTextContent(/planes/i)
  expect(text.areas.globe(false)).toMatch(/There are satellites on the way/)
})

test.each([null, { name: 'Greenwich', latitude: 51.4779, longitude: 0, heightKm: 0 }])(
  'a link to a plane says why it cannot be followed, with or without a place',
  (place) => {
    useObserverStore.setState({ place })
    openShared({
      view: 'sky',
      time: null,
      object: { kind: 'aircraft', id: 'abc123', name: 'BAW123' },
    })
    expect(useShareStore.getState().message).toMatch(/doesn’t show planes/)
  },
)
