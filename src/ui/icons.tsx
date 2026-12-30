/**
 * The site's small pictures. All of them come from Phosphor, at one size and one weight. Whatever
 * shows one says what it means in words.
 */
import { QuestionIcon as QuizShape } from '@phosphor-icons/react/dist/csr/Question'
import { XIcon as CloseShape } from '@phosphor-icons/react/dist/csr/X'
import { MagnifyingGlassIcon as SearchShape } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { CheckIcon as CheckShape } from '@phosphor-icons/react/dist/csr/Check'
import { GithubLogoIcon as GitHubShape } from '@phosphor-icons/react/dist/csr/GithubLogo'
import { ListIcon as MenuShape } from '@phosphor-icons/react/dist/csr/List'
import { BinocularsIcon as PassesShape } from '@phosphor-icons/react/dist/csr/Binoculars'
import { MoonStarsIcon as SkyShape } from '@phosphor-icons/react/dist/csr/MoonStars'
import { GlobeHemisphereWestIcon as GlobeShape } from '@phosphor-icons/react/dist/csr/GlobeHemisphereWest'
import { PlanetIcon as SolarShape } from '@phosphor-icons/react/dist/csr/Planet'
import { MapPinIcon as PlaceShape } from '@phosphor-icons/react/dist/csr/MapPin'
import { AirplaneTiltIcon as PlaneShape } from '@phosphor-icons/react/dist/csr/AirplaneTilt'
import { ArrowLeftIcon as BackShape } from '@phosphor-icons/react/dist/csr/ArrowLeft'
import { ArrowsOutCardinalIcon as ArrangeShape } from '@phosphor-icons/react/dist/csr/ArrowsOutCardinal'
import { SquareHalfIcon as SquareHalfShape } from '@phosphor-icons/react/dist/csr/SquareHalf'
import { SquareIcon as SquareShape } from '@phosphor-icons/react/dist/csr/Square'
import { FrameCornersIcon as FillShape } from '@phosphor-icons/react/dist/csr/FrameCorners'
import { ArrowCounterClockwiseIcon as ResetShape } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise'
import { MinusIcon as MinusShape } from '@phosphor-icons/react/dist/csr/Minus'
import { PlusIcon as PlusShape } from '@phosphor-icons/react/dist/csr/Plus'
import { ListBulletsIcon as ListShape } from '@phosphor-icons/react/dist/csr/ListBullets'
import { BookmarkSimpleIcon as LogShape } from '@phosphor-icons/react/dist/csr/BookmarkSimple'
import { ShareNetworkIcon as ShareShape } from '@phosphor-icons/react/dist/csr/ShareNetwork'
import { MoonIcon as NightShape } from '@phosphor-icons/react/dist/csr/Moon'
import { SunIcon as LightShape } from '@phosphor-icons/react/dist/csr/Sun'
import { MonitorIcon as SystemShape } from '@phosphor-icons/react/dist/csr/Monitor'
import { RewindIcon as SlowerShape } from '@phosphor-icons/react/dist/csr/Rewind'
import { FastForwardIcon as FasterShape } from '@phosphor-icons/react/dist/csr/FastForward'
import { PlayIcon as PlayShape } from '@phosphor-icons/react/dist/csr/Play'
import { PauseIcon as PauseShape } from '@phosphor-icons/react/dist/csr/Pause'
import { CrosshairIcon as GoToShape } from '@phosphor-icons/react/dist/csr/Crosshair'
import { PaintBrushIcon as LookShape } from '@phosphor-icons/react/dist/csr/PaintBrush'
import { RulerIcon as UnitsShape } from '@phosphor-icons/react/dist/csr/Ruler'
import { PersonArmsSpreadIcon as ComfortShape } from '@phosphor-icons/react/dist/csr/PersonArmsSpread'
import { AppWindowIcon as WindowsShape } from '@phosphor-icons/react/dist/csr/AppWindow'
import { InfoIcon as InfoShape } from '@phosphor-icons/react/dist/csr/Info'
import { CaretRightIcon as NextShape } from '@phosphor-icons/react/dist/csr/CaretRight'
import { CaretDownIcon as OpenShape } from '@phosphor-icons/react/dist/csr/CaretDown'
import { CityIcon as CityShape } from '@phosphor-icons/react/dist/csr/City'
import { MapTrifoldIcon as LandmarksShape } from '@phosphor-icons/react/dist/csr/MapTrifold'
import { ArrowsInIcon as FlyShape } from '@phosphor-icons/react/dist/csr/ArrowsIn'
import { TextTIcon as LabelsShape } from '@phosphor-icons/react/dist/csr/TextT'
import { SmileyIcon as KidShape } from '@phosphor-icons/react/dist/csr/Smiley'
import { WavesIcon as MotionShape } from '@phosphor-icons/react/dist/csr/Waves'
import { GaugeIcon as SpeedShape } from '@phosphor-icons/react/dist/csr/Gauge'
import { EyeIcon as EyeShape } from '@phosphor-icons/react/dist/csr/Eye'
import { SignpostIcon as TourShape } from '@phosphor-icons/react/dist/csr/Signpost'
import { ScalesIcon as CreditsShape } from '@phosphor-icons/react/dist/csr/Scales'
import { BroadcastIcon as SatelliteShape } from '@phosphor-icons/react/dist/csr/Broadcast'
import { StarIcon as StarShape } from '@phosphor-icons/react/dist/csr/Star'
import { LineSegmentsIcon as ConstellationShape } from '@phosphor-icons/react/dist/csr/LineSegments'
import { ClockIcon as ClockShape } from '@phosphor-icons/react/dist/csr/Clock'
import { MagnifyingGlassPlusIcon as ZoomInShape } from '@phosphor-icons/react/dist/csr/MagnifyingGlassPlus'
import { MagnifyingGlassMinusIcon as ZoomOutShape } from '@phosphor-icons/react/dist/csr/MagnifyingGlassMinus'
import { VideoCameraIcon as CameraShape } from '@phosphor-icons/react/dist/csr/VideoCamera'
import type { Icon as Shape } from '@phosphor-icons/react/dist/lib/types'
import type { ReactElement } from 'react'

export type Icon = (props: { className?: string }) => ReactElement

const icon =
  (Picture: Shape): Icon =>
  ({ className = '' }) => <Picture aria-hidden className={`size-5 shrink-0 ${className}`} />

export const CloseIcon = icon(CloseShape)
export const QuizIcon = icon(QuizShape)
export const SearchIcon = icon(SearchShape)
export const CheckIcon = icon(CheckShape)
export const GitHubIcon = icon(GitHubShape)
export const MenuIcon = icon(MenuShape)
export const PassesIcon = icon(PassesShape)
export const SkyIcon = icon(SkyShape)
export const GlobeIcon = icon(GlobeShape)
export const SolarIcon = icon(SolarShape)
export const PlaceIcon = icon(PlaceShape)
export const PlaneIcon = icon(PlaneShape)
export const BackIcon = icon(BackShape)
export const ArrangeIcon = icon(ArrangeShape)
export const SquareHalfIcon = icon(SquareHalfShape)
export const SquareIcon = icon(SquareShape)
export const FillIcon = icon(FillShape)
export const ResetIcon = icon(ResetShape)
export const MinusIcon = icon(MinusShape)
export const PlusIcon = icon(PlusShape)
export const ListIcon = icon(ListShape)
export const LogIcon = icon(LogShape)
export const ShareIcon = icon(ShareShape)
export const NightIcon = icon(NightShape)
export const LightIcon = icon(LightShape)
export const SystemIcon = icon(SystemShape)
export const SlowerIcon = icon(SlowerShape)
export const FasterIcon = icon(FasterShape)
export const PlayIcon = icon(PlayShape)
export const PauseIcon = icon(PauseShape)
export const GoToIcon = icon(GoToShape)
export const LookIcon = icon(LookShape)
export const UnitsIcon = icon(UnitsShape)
export const ComfortIcon = icon(ComfortShape)
export const WindowsIcon = icon(WindowsShape)
export const InfoIcon = icon(InfoShape)
export const NextIcon = icon(NextShape)
export const OpenIcon = icon(OpenShape)
export const CityIcon = icon(CityShape)
export const LandmarksIcon = icon(LandmarksShape)
export const FlyIcon = icon(FlyShape)
export const LabelsIcon = icon(LabelsShape)
export const KidIcon = icon(KidShape)
export const MotionIcon = icon(MotionShape)
export const SpeedIcon = icon(SpeedShape)
export const EyeIcon = icon(EyeShape)
export const TourIcon = icon(TourShape)
export const CreditsIcon = icon(CreditsShape)
export const SatelliteIcon = icon(SatelliteShape)
export const StarIcon = icon(StarShape)
export const ConstellationIcon = icon(ConstellationShape)
export const ClockIcon = icon(ClockShape)
export const ZoomInIcon = icon(ZoomInShape)
export const ZoomOutIcon = icon(ZoomOutShape)
export const CameraIcon = icon(CameraShape)
