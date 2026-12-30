import { useId, useState, type ReactNode } from 'react'
import { useAppearanceStore, type Mode } from '../../store/appearance-store.ts'
import {
  useSettingsStore,
  type LabelDensity,
  type Settings,
  type Units,
} from '../../store/settings-store.ts'
import { useLayerStore } from '../../store/layer-store.ts'
import { useQuizStore } from '../../store/quiz-store.ts'
import { useTourStore } from '../../store/tour-store.ts'
import { useViewStore, type View } from '../../store/view-store.ts'
import { useWindowStore } from '../../store/window-store.ts'
import { text } from '../../text/text.ts'
import { Button } from '../Button.tsx'
import { Dialog } from '../Dialog.tsx'
import {
  CameraIcon,
  ComfortIcon,
  CreditsIcon,
  InfoIcon,
  LandmarksIcon,
  LightIcon,
  ListIcon,
  LogIcon,
  LookIcon,
  NextIcon,
  NightIcon,
  QuizIcon,
  SatelliteIcon,
  ShareIcon,
  SkyIcon,
  SystemIcon,
  TourIcon,
  UnitsIcon,
  WindowsIcon,
  type Icon,
} from '../icons.tsx'
import { ROW } from '../row.ts'
import { Segments } from '../Segments.tsx'
import { Switch } from '../Switch.tsx'
import { useMedia } from '../useMedia.ts'
import { LayerSwitches, SatelliteSwitches } from './LayerSwitches.tsx'
import { ThemePicker } from './ThemePicker.tsx'

const words = text.settings

const MODES: readonly (readonly [mode: Mode, name: string, picture: Icon])[] = [
  ['system', words.system, SystemIcon],
  ['light', words.light, LightIcon],
  ['dark', words.dark, NightIcon],
]
const UNITS: readonly (readonly [units: Units, name: string])[] = [
  ['metric', words.metric],
  ['imperial', words.imperial],
]
const DENSITIES: readonly (readonly [density: LabelDensity, name: string])[] = [
  ['few', words.few],
  ['normal', words.normal],
  ['many', words.many],
]

/** Pages that open in place of the menu. */
const LINKS = [
  ['list', text.list.title, ListIcon],
  ['landmarks', text.landmarkList.title, LandmarksIcon],
  ['cameras', text.cameras.title, CameraIcon],
  ['log', text.log.title, LogIcon],
  ['share', text.share.title, ShareIcon],
] as const
/** The same, but at the end, because few people need them. */
const PAGES = [
  ['about', text.about.title, InfoIcon],
  ['credits', text.credits.title, CreditsIcon],
] as const
export type MenuPage = (typeof LINKS | typeof PAGES)[number][0]

type Section = 'layers' | 'satellites' | 'look' | 'units' | 'comfort' | 'windows' | 'site'

/** What there is depends on the view, because each has other things to switch on and off. */
function listSections(view: View): readonly (readonly [Section, string, Icon])[] {
  const hasSatellites = view === 'sky' || view === 'globe'
  return [
    ...(view === 'detail' ? [] : [['layers', text.menu.legends[view], SkyIcon] as const]),
    ...(hasSatellites ? [['satellites', text.menu.groups, SatelliteIcon] as const] : []),
    ['look', words.look, LookIcon],
    ['units', words.sky, UnitsIcon],
    ['comfort', words.comfort, ComfortIcon],
    ['windows', words.windows, WindowsIcon],
    ['site', words.more, InfoIcon],
  ]
}

/** Whether a page has anything to do with the view that is open. */
function isOffered(page: MenuPage, view: View): boolean {
  if (page === 'landmarks') return view === 'globe'
  return page !== 'list' || view === 'sky' || view === 'globe'
}

interface Props {
  onClose: () => void
  /** Opens a page in place of the menu. */
  onOpen: (page: MenuPage) => void
}

type OnOff = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

/**
 * What the view shows, the settings, and the way to every other page. Each change shows at once. The
 * list on the left has them all.
 */
export function MenuDialog({ onClose, onOpen }: Props) {
  const settings = useSettingsStore()
  const appearance = useAppearanceStore()
  const resetLayers = useLayerStore((state) => state.reset)
  const view = useViewStore((state) => state.view)
  const sections = listSections(view)
  const openQuiz = useQuizStore((state) => state.open)
  const startTour = useTourStore((state) => state.start)
  const areWindowsMoved = useWindowStore(({ frames }) => Object.keys(frames).length > 0)
  const resetWindows = useWindowStore((state) => state.reset)
  const isMotionReducedByDevice = useMedia('(prefers-reduced-motion: reduce)')
  const [wasReset, setWasReset] = useState(false)
  const id = useId()

  function change(changes: Partial<Settings>) {
    setWasReset(false)
    settings.change(changes)
  }

  const onOff = (key: OnOff, name: string, note: string) => (
    <OnOffSetting
      name={name}
      note={note}
      isOn={settings[key]}
      onToggle={() => change({ [key]: !settings[key] })}
    />
  )

  function goTo(section: Section) {
    const heading = document.getElementById(`${id}-${section}`)
    heading?.scrollIntoView?.({ block: 'start' })
    heading?.focus({ preventScroll: true })
  }

  const group = (section: Section, children: ReactNode) => (
    <Group id={`${id}-${section}`} title={sections.find(([one]) => one === section)?.[1] ?? ''}>
      {children}
    </Group>
  )

  return (
    <Dialog
      name="settings"
      title={text.menu.open}
      width="widest"
      onClose={onClose}
      renderFooter={(close) => (
        <>
          <output className="mr-auto text-sm text-muted">
            {wasReset ? words.wasReset : words.remembered}
          </output>
          <Button
            look="other"
            onClick={() => {
              settings.reset()
              appearance.reset()
              resetLayers()
              resetWindows()
              setWasReset(true)
            }}
          >
            {words.reset}
          </Button>
          <Button onClick={close}>{text.close}</Button>
        </>
      )}
    >
      {(close) => (
        // Measured by the window and not by the screen, because the window can be made narrow.
        <div className="@container">
          <div className="flex flex-col gap-6 @2xl:grid @2xl:grid-cols-[13.5rem_1fr]">
            <nav aria-label={words.sections} className="w-full self-start @2xl:sticky @2xl:top-0">
              <ul className="-ml-2 flex flex-col gap-0.5">
                {LINKS.filter(([page]) => isOffered(page, view)).map(([page, name, Picture]) => (
                  <li key={page}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => {
                        // First, so that the focus goes back to where it was, and returns there again.
                        close()
                        onOpen(page)
                      }}
                      className={NAV_ITEM}
                    >
                      <Picture />
                      {name}
                      <NextIcon className="ml-auto" />
                    </button>
                  </li>
                ))}
                {view === 'globe' && (
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        openQuiz()
                      }}
                      className={NAV_ITEM}
                    >
                      <QuizIcon />
                      {text.quiz.title}
                      <NextIcon className="ml-auto" />
                    </button>
                  </li>
                )}
                {/* Without room beside them, the sections follow at once, so only the pages are here. */}
                {sections.map(([section, name, Picture], index) => (
                  <li
                    key={section}
                    className={`hidden @2xl:block ${index === 0 ? 'mt-2 border-t border-ink/10 pt-2' : ''}`}
                  >
                    <button type="button" onClick={() => goTo(section)} className={NAV_ITEM}>
                      <Picture />
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
            <div className="flex min-w-0 flex-col gap-7">
              {view !== 'detail' && group('layers', <LayerSwitches view={view} />)}
              {(view === 'sky' || view === 'globe') &&
                group('satellites', <SatelliteSwitches view={view} />)}
              {group(
                'look',
                <>
                  <Choice name={words.mode} note={words.modeNote}>
                    <Segments
                      label={words.mode}
                      options={MODES}
                      chosen={appearance.mode}
                      onChoose={(mode) => {
                        setWasReset(false)
                        appearance.change({ mode })
                      }}
                    />
                  </Choice>
                  <ThemePicker onChoose={() => setWasReset(false)} />
                  <OnOffSetting
                    name={words.redTheme}
                    note={words.redThemeNote}
                    isOn={appearance.isRed}
                    onToggle={() => {
                      setWasReset(false)
                      appearance.change({ isRed: !appearance.isRed })
                    }}
                  />
                </>,
              )}
              {group(
                'units',
                <>
                  <Choice name={words.units} note={words.unitsNote[settings.units]}>
                    <Segments
                      label={words.units}
                      options={UNITS}
                      chosen={settings.units}
                      onChoose={(units) => change({ units })}
                    />
                  </Choice>
                  <Choice name={words.labelDensity} note={words.labelDensityNote}>
                    <Segments
                      label={words.labelDensity}
                      options={DENSITIES}
                      chosen={settings.labelDensity}
                      onChoose={(labelDensity) => change({ labelDensity })}
                    />
                  </Choice>
                </>,
              )}
              {group(
                'comfort',
                <>
                  {onOff('kidMode', words.kidMode, words.kidModeNote)}
                  {onOff(
                    'reducedMotion',
                    words.reducedMotion,
                    isMotionReducedByDevice ? words.reducedMotionByDevice : words.reducedMotionNote,
                  )}
                  {onOff('performanceMode', words.performanceMode, words.performanceModeNote)}
                </>,
              )}
              {group(
                'windows',
                <Choice name={words.windowPlaces} note={words.windowPlacesNote}>
                  <Button look="other" disabled={!areWindowsMoved} onClick={resetWindows}>
                    {words.putWindowsBack}
                  </Button>
                </Choice>,
              )}
              {group(
                'site',
                <ul className="p-1">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        close()
                        startTour()
                      }}
                      className={`kid:min-h-14 ${ROW}`}
                    >
                      <TourIcon className="text-muted" />
                      {words.replayTour}
                      <NextIcon className="ml-auto text-muted" />
                    </button>
                  </li>
                  {PAGES.map(([page, name, Picture]) => (
                    <li key={page}>
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        onClick={() => {
                          // First, so that the focus goes back to where it was, and returns there again.
                          close()
                          onOpen(page)
                        }}
                        className={`kid:min-h-14 ${ROW}`}
                      >
                        <Picture className="text-muted" />
                        {name}
                        <NextIcon className="ml-auto text-muted" />
                      </button>
                    </li>
                  ))}
                </ul>,
              )}
            </div>
          </div>
        </div>
      )}
    </Dialog>
  )
}

const NAV_ITEM =
  'flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 text-left text-sm font-medium text-muted hover:bg-ink/10 hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink pointer-coarse:min-h-11 kid:text-base'

/** A title, with its settings on one card, a row for each. */
const Group = ({ id, title, children }: { id: string; title: string; children: ReactNode }) => (
  <section aria-labelledby={id}>
    <h3
      id={id}
      tabIndex={-1}
      className="mb-2 scroll-mt-4 rounded text-sm font-semibold text-muted focus:outline-none"
    >
      {title}
    </h3>
    <div className="divide-y divide-ink/10 rounded-xl bg-raised">{children}</div>
  </section>
)

function OnOffSetting({
  name,
  note,
  isOn,
  onToggle,
}: {
  name: string
  note: string
  isOn: boolean
  onToggle: () => void
}) {
  const noteId = useId()
  return (
    // The note is inside the row but not inside the label, so that it is not a part of the name.
    <div className="relative px-4 py-2.5">
      <Switch
        className="min-h-0! font-medium after:absolute after:inset-0"
        name={name}
        describedBy={noteId}
        isOn={isOn}
        onToggle={onToggle}
      />
      <p id={noteId} className="pr-14 text-sm text-muted">
        {note}
      </p>
    </div>
  )
}

/** The name of a choice, beside it. The choice says its own name to a screen reader. */
const Choice = ({ name, note, children }: { name: string; note: string; children: ReactNode }) => (
  <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3">
    <div className="min-w-40 flex-1">
      <p aria-hidden className="font-medium">
        {name}
      </p>
      <p className="text-sm text-muted">{note}</p>
    </div>
    {children}
  </div>
)
