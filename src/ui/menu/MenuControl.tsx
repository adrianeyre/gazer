import { Suspense, useState, type ComponentType } from 'react'
import { useLandmarkListStore } from '../../store/landmark-list-store.ts'
import { text } from '../../text/text.ts'
import { AboutDialog } from '../about/AboutDialog.tsx'
import { CamerasDialog } from '../cameras/CamerasDialog.tsx'
import { HudButton } from '../HudButton.tsx'
import { MenuIcon } from '../icons.tsx'
import { loadLater } from '../load-later.ts'
import { SkyListDialog } from '../list/SkyListDialog.tsx'
import { ShareDialog } from '../share/ShareDialog.tsx'
import { SpottedDialog } from '../spotted/SpottedDialog.tsx'
import { MenuDialog, type MenuPage } from './MenuDialog.tsx'

const CreditsDialog = loadLater(() => import('../about/CreditsDialog.tsx'))
const LandmarkListDialog = loadLater(() => import('../landmarks/LandmarkListDialog.tsx'))

const PAGES: Record<Exclude<MenuPage, 'landmarks'>, ComponentType<{ onClose: () => void }>> = {
  list: SkyListDialog,
  cameras: CamerasDialog,
  log: SpottedDialog,
  share: ShareDialog,
  about: AboutDialog,
  credits: CreditsDialog,
}

/** The button in the top right corner, which opens the menu and the pages it leads on to. */
export function MenuControl() {
  const [open, setOpen] = useState<keyof typeof PAGES | 'menu' | null>(null)
  const isListOpen = useLandmarkListStore((state) => state.isOpen)
  const openLandmarks = useLandmarkListStore((state) => state.open)
  const Page = open && open !== 'menu' ? PAGES[open] : null
  /** A browser says that a dialog has closed a moment later, when the next may be open already. */
  const closeOnly = (dialog: typeof open) => () =>
    setOpen((current) => (current === dialog ? null : current))

  return (
    <>
      <HudButton isInBar aria-haspopup="dialog" onClick={() => setOpen('menu')}>
        <MenuIcon />
        <span className="max-sm:sr-only">{text.menu.open}</span>
      </HudButton>
      {open === 'menu' && (
        <MenuDialog
          onClose={closeOnly('menu')}
          onOpen={(page) => {
            // It has a store of its own, because closing a card can open it too.
            if (page !== 'landmarks') setOpen(page)
            else {
              setOpen(null)
              openLandmarks()
            }
          }}
        />
      )}
      <Suspense fallback={null}>{isListOpen && <LandmarkListDialog />}</Suspense>
      <Suspense fallback={null}>{Page && <Page onClose={closeOnly(open)} />}</Suspense>
    </>
  )
}
