import { Fragment, Suspense, useEffect } from 'react'
import { DetailView } from '../scene/detail/DetailView.tsx'
import { CONTROLS } from '../scene/free-area.ts'
import { GlobeView } from '../scene/globe/GlobeView.tsx'
import { SkyView } from '../scene/SkyView.tsx'
import { SolarView } from '../scene/solar/SolarView.tsx'
import { startAircraft } from '../store/aircraft-store.ts'
import { startClock } from '../store/clock-store.ts'
import { useGraphicsStore } from '../store/graphics-store.ts'
import { useLandmarkStore } from '../store/landmark-store.ts'
import { usePerformanceStore } from '../store/performance-store.ts'
import { useQuizStore } from '../store/quiz-store.ts'
import { startSatellites } from '../store/satellite-store.ts'
import { useSelectionStore } from '../store/selection-store.ts'
import { useSettingsStore } from '../store/settings-store.ts'
import { useShareStore } from '../store/share-store.ts'
import { useCameraStore } from '../store/camera-store.ts'
import { useUpdateStore } from '../store/update-store.ts'
import { useViewStore } from '../store/view-store.ts'
import { AircraftStatus } from '../ui/AircraftStatus.tsx'
import { BackButton } from '../ui/BackButton.tsx'
import { CameraWindow } from '../ui/cameras/CameraWindow.tsx'
import { ObjectCard } from '../ui/card/ObjectCard.tsx'
import { FollowMessage } from '../ui/FollowMessage.tsx'
import { Footer } from '../ui/footer/Footer.tsx'
import { GlobeHome } from '../ui/GlobeHome.tsx'
import { GraphicsMessage } from '../ui/GraphicsMessage.tsx'
import { HudBar } from '../ui/HudBar.tsx'
import { Heading } from '../ui/Heading.tsx'
import { PassControl } from '../ui/passes/PassControl.tsx'
import { PerformanceNotice } from '../ui/PerformanceNotice.tsx'
import { PlanesNotice } from '../ui/PlanesNotice.tsx'
import { PhoneControl } from '../ui/PhoneControl.tsx'
import { QuizButton } from '../ui/quiz/QuizButton.tsx'
import { SatelliteStatus } from '../ui/SatelliteStatus.tsx'
import { SearchControl } from '../ui/search/SearchControl.tsx'
import { followSharedLinks } from '../ui/share/open-shared.ts'
import { ShareMessage } from '../ui/share/ShareMessage.tsx'
import { loadLater } from '../ui/load-later.ts'
import { MenuControl } from '../ui/menu/MenuControl.tsx'
import { SolarControls } from '../ui/SolarControls.tsx'
import { ViewSwitcher } from '../ui/ViewSwitcher.tsx'
import { TimeControl } from '../ui/TimeControl.tsx'
import { Tour } from '../ui/tour/Tour.tsx'
import { WINDOW_AREA } from '../ui/window/useWindowFrame.ts'
import { ZoomControl } from '../ui/ZoomControl.tsx'
import { useShownView } from './useShownView.ts'
import { UpdateNotice } from '../ui/UpdateNotice.tsx'
import { PlaceControl } from '../ui/place/PlaceControl.tsx'

const LandmarkCards = loadLater(() => import('../ui/landmarks/LandmarkCards.tsx'))
const QuizWindow = loadLater(() => import('../ui/quiz/QuizWindow.tsx'))

// Once, before anything is drawn, because the check creates a WebGL context.
useGraphicsStore.getState().check()

export function App() {
  const { status: graphics, attempt } = useGraphicsStore()
  const canDraw = graphics === 'working'
  const view = useViewStore((state) => state.view)
  const shown = useShownView()
  const hasObject = useSelectionStore((state) => state.selected !== null)
  const hasLandmark = useLandmarkStore((state) => state.picked !== null)
  const hasCard = hasObject || hasLandmark
  const isQuizOpen = useQuizStore(({ stage }) => stage !== 'closed')
  /** Whether a phone needs the place of the zoom buttons. “Find it” needs the buttons more. */
  const isQuizTall = useQuizStore(
    ({ stage, kind }) => stage !== 'closed' && !(stage === 'asking' && kind === 'find'),
  )
  const hasCamera = useCameraStore((state) => state.open !== null)
  const hasShareMessage = useShareStore(({ message }) => message !== null)
  const hasSuggestion = usePerformanceStore((state) => state.isSuggested)
  const hasUpdate = useUpdateStore((state) => state.update !== null)

  useEffect(startClock, [])
  // These go on without a picture, because the list, the search and the cards use them too.
  useEffect(() => startAircraft(), [])
  useEffect(() => startSatellites(), [])
  useEffect(() => followSharedLinks(), [])
  useLooks()

  const isDetail = view === 'detail'
  const hasSkyObjects = view === 'sky' || view === 'globe'

  return (
    <div className="flex h-full flex-col">
      {/* Everything but the footer, which never covers any of it. */}
      <div {...{ [WINDOW_AREA]: '' }} className="relative min-h-0 flex-1 overflow-hidden">
        {graphics !== 'missing' && (
          // It stays while the picture is lost, because the browser may bring it back by itself.
          <div className={canDraw ? 'h-full' : 'invisible h-full'} inert={!canDraw}>
            <Fragment key={attempt}>
              {shown === 'sky' && <SkyView />}
              {shown === 'globe' && <GlobeView />}
              {shown === 'solar' && <SolarView />}
              {shown === 'detail' && <DetailView />}
            </Fragment>
          </div>
        )}
        <GraphicsMessage status={graphics} />
        {/* The sky can still be dragged between the controls. In front while "Menu" is open, so that it covers a card. */}
        <div className="pointer-events-none absolute top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] left-[max(1rem,env(safe-area-inset-left))] flex flex-col gap-2 has-aria-expanded:z-10 cramped:inset-x-2 cramped:top-2 cramped:gap-1">
          {/* In front, so that "Menu" opens over what is below. With room, all of it is one row, in the
            order that the Tab key goes. On a phone, the tools move up beside the place. */}
          <div
            {...{ [CONTROLS]: 'top' }}
            className="z-10 flex flex-wrap items-center gap-2 cramped:gap-1"
          >
            {isDetail ? (
              <BackButton />
            ) : (
              // A long name is cut short to keep to one row, unless the text is very large.
              <div className="flex min-w-16 flex-1 basis-16 xl:flex-none xl:basis-auto">
                <PlaceControl />
              </div>
            )}
            {/* The Solar System View has no planes or satellites to say anything about. */}
            {hasSkyObjects && (
              <div className="flex gap-2 max-xl:order-2 cramped:contents">
                <AircraftStatus />
                {view === 'sky' && canDraw && <Heading />}
              </div>
            )}
            {!isDetail && (
              <div className="ml-auto max-w-full max-xl:order-3 xl:mx-auto cramped:ml-0">
                <ViewSwitcher />
              </div>
            )}
            <HudBar
              className={`max-xl:order-1 max-xl:ml-auto cramped:ml-0 ${isDetail ? 'ml-auto' : ''}`}
            >
              {!isDetail && <SearchControl />}
              {!isDetail && <PassControl />}
              <MenuControl />
            </HudBar>
          </div>
          {hasSkyObjects && <SatelliteStatus />}
          <ShareMessage />
          {/* One at a time, so that they never fill a phone. */}
          <PerformanceNotice isWaiting={hasShareMessage} />
          <UpdateNotice isWaiting={hasShareMessage || hasSuggestion} />
          {hasSkyObjects && (
            <PlanesNotice isWaiting={hasShareMessage || hasSuggestion || hasUpdate} />
          )}
        </div>
        {/* On a phone, the card is a sheet along the bottom, and the rest sits on top of it. With more
          room, it is on the right, so that the middle of the sky stays clear. With very large text,
          there is only room for the card, until it is closed. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex max-h-full flex-col items-center gap-2 sm:right-[max(1rem,env(safe-area-inset-right))] sm:bottom-4 sm:left-[max(1rem,env(safe-area-inset-left))]">
          <div
            {...{ [CONTROLS]: 'bottom' }}
            // On a phone, the quiz needs the room for the globe, and there is no room for these over both
            // a card and an Onboard Camera.
            className={`flex w-full flex-col items-center gap-2 px-4 last:pb-4 sm:items-start sm:px-0 sm:last:pb-0 xl:items-center cramped:px-2 cramped:not-last:hidden ${(hasCamera && hasCard) || (isQuizOpen && view === 'globe') ? 'max-sm:hidden' : ''}`}
          >
            <FollowMessage />
            {view === 'sky' && canDraw && (
              <div className={hasCamera ? 'max-sm:[@media(max-height:48rem)]:hidden' : 'contents'}>
                <PhoneControl />
              </div>
            )}
            {view === 'globe' && canDraw && (
              // The same goes for this. What the card is about has to show above it.
              <div className={`contents ${hasCard ? 'max-sm:hidden' : ''}`}>
                <GlobeHome />
              </div>
            )}
            {view === 'globe' && <QuizButton />}
            {view === 'solar' && canDraw && <SolarControls />}
            <TimeControl />
          </div>
          <ObjectCard />
          <Suspense fallback={null}>{view === 'globe' && <LandmarkCards />}</Suspense>
          <Suspense fallback={null}>{view === 'globe' && isQuizOpen && <QuizWindow />}</Suspense>
          <CameraWindow />
        </div>
        {canDraw && (
          // On a phone, a card needs the room.
          <div
            className={`pointer-events-none absolute top-1/2 left-[max(1rem,env(safe-area-inset-left))] -translate-y-1/2 cramped:hidden [@media(max-height:30rem)]:hidden ${hasCard || (view === 'globe' && isQuizTall) ? 'max-sm:hidden' : ''}`}
          >
            <ZoomControl />
          </div>
        )}
      </div>
      <Footer />
      <Tour />
    </div>
  )
}

/** Tells `index.css` about the settings that change how everything looks. */
function useLooks() {
  const { kidMode, reducedMotion } = useSettingsStore()
  useEffect(() => {
    document.documentElement.toggleAttribute('data-kid', kidMode)
    document.documentElement.toggleAttribute('data-still', reducedMotion)
  }, [kidMode, reducedMotion])
}
