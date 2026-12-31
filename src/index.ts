export { renderParticipant } from './components/renderStructure/renderParticipant';
export { renderParticipantInput } from './components/renderStructure/renderParticipantInput';
export { renderRoundHeader } from './components/renderStructure/renderRoundHeader';
export { renderStructure, applyFavourites } from './components/renderStructure/renderStructure';
export { renderContainer } from './components/renderStructure/renderContainer';
export { renderMatchUpInPlace } from './components/renderStructure/renderMatchUpInPlace';
export { renderRoundPager } from './components/renderStructure/renderRoundPager';
export { renderMatchUp } from './components/renderStructure/renderMatchUp';
export { compositions } from './compositions/compositions';
export { resolvePublishedComposition } from './compositions/resolvePublishedComposition';
export { showsConnectors } from './compositions/showsConnectors';
export type { DisplayExtensionValue } from './compositions/resolvePublishedComposition';
export { renderRound } from './components/renderStructure/renderRound';
export { buildStructureMinimap } from './components/renderStructure/renderStructureMinimap';
export type { StructureMinimapOptions } from './components/renderStructure/renderStructureMinimap';

// Schematic Structure — compact bracket preview (no participant details)
export {
  renderSchematicStructure,
  renderSchematicRound,
  renderSchematicMatchUp
} from './components/renderSchematicStructure';
export type { SchematicMatchUp, SchematicOptions } from './components/renderSchematicStructure';

export { cModal } from './components/modal/cmodal';

// Mock participants generator modal
export { getMockParticipantsModal } from './components/modal/mockParticipants';
export type { MockParticipantsConfig } from './components/modal/mockParticipants';

// Generate teams modal
export { getGenerateTeamsModal } from './components/modal/generateTeamsModal';
export type { GenerateTeamsConfig } from './components/modal/generateTeamsModal';

// PDF composition modals
export { openCompositionEditorModal } from './components/modal/compositionEditorModal';
export type { CompositionEditorResult, CompositionEditorOptions } from './components/modal/compositionEditorModal';
export { openScheduleCellConfigModal } from './components/modal/scheduleCellConfigModal';
export type { ScheduleCellDisplayConfig, ScheduleCellConfigOptions } from './components/modal/scheduleCellConfigModal';

// Match format selector modal
export { getMatchUpFormatModal } from './components/matchUpFormat/matchUpFormat';

// Age category editor modal
export { getAgeCategoryModal } from './components/categories/ageCategory/ageCategory';
export type { AgeCategoryConfig } from './components/categories/ageCategory/ageCategory';
export { getCategoryModal } from './components/categories/category/category';
export type { CategoryConfig, Category } from './components/categories/category/category';

// Flight profile editor modal
export { getFlightProfileModal } from './components/flightProfile/flightProfileNew';
export type { FlightProfileConfig } from './components/flightProfile/flightProfileNew';
export { mountRoundProfileEditor, defaultProblemMessage } from './components/roundProfile/roundProfileEditor';
export type {
  RoundProfileEditorController,
  RoundProfileEditorOptions,
  RoundProfileEditorLabels
} from './components/roundProfile/roundProfileEditor';
export {
  defaultProfile,
  isRoundProfileEditable,
  losersLeavingRound,
  luckyLosersNeeded,
  roundRange,
  sanitizeProfile,
  setRound,
  validateRoundProfile,
  type RoundProfileProblem
} from './components/roundProfile/roundProfileLogic';

// Score Entry — the scoring dialog: a card in a modal, with three interchangeable entry approaches
// (Dynamic Sets, Free Score, Dial Pad) over one set of geometry, a live format picker, irregular endings
// and their policy reason codes, and reopening a recorded outcome. It replaced `scoringModal`, which was
// removed once TMX had moved over (CA, 2026-10-25: "the new score entry is BEAUTIFUL and working great!").
//
// `renderScoreEntryCard` is deliberately NOT exported yet. The card is the unlocked lower level (it
// returns an element, so it can sit inline in a schedule row), but nothing has asked for it inline, and
// an export is a promise about a shape that is still moving. Export it when a host needs it.
export type { StatusCodeGroups, StatusCodeEntry } from './components/scoring/logic/statusCodes';
export type { SetScore } from './components/scoring/types';
export { openScoreEntryDialog } from './components/scoring/scoreEntryDialog';
export type {
  ScoreEntryDialogParams,
  ScoreEntryApproach,
  ScoreEntryDialog
} from './components/scoring/scoreEntryDialog';
export type { ScoreEntryOutcome, ScoreEntryCard } from './components/scoring/scoreEntryCard';
// The engine-ready shape the dialog's `onSubmit` reports as `outcome`, and the mapping behind it, for a host
// that builds an outcome by hand (an import, a correction) and wants the same rules.
export { toEngineOutcome } from './components/scoring/logic/engineOutcome';
// Every word the dialog shows, in English, keyed for a host's translations: pass them through the dialog's
// `labels`, beside the status names. `scoreEntryText` is how the dialog reads one, for a host that wants
// the same fallback.
export { SCORE_ENTRY_TEXT, scoreEntryText } from './components/scoring/logic/scoreEntryText';
export type { ScoreEntryTextKey, ScoreEntryLabels } from './components/scoring/logic/scoreEntryText';
export type { EngineOutcome as ScoreEntryEngineOutcome } from './components/scoring/logic/engineOutcome';

// Dynamic Sets state management API (pure functions, testable)
export {
  getSetFormatForIndex,
  isSetTiebreakOnly,
  isSetTimed,
  getMaxAllowedScore,
  isSetComplete,
  getSetWinner,
  isMatchComplete,
  getMatchWinner,
  calculateComplement,
  shouldApplySmartComplement,
  shouldShowTiebreak,
  shouldCreateNextSet,
  buildSetScore
} from './components/scoring/logic/dynamicSetsLogic';
export type { SetFormat, MatchUpConfig, SmartComplementResult } from './components/scoring/logic/dynamicSetsLogic';

// Drawer component
export { drawer, initDrawer } from './components/drawer/drawer';
export type { DrawerOptions } from './components/drawer/drawer';

// Theme variables (CSS bundled in courthive-components.css)
import './styles/theme.css';
import './styles/themes.css';
import './styles/palettes.css';
import './styles/draw.css';
import './styles/schematic.css';
import './components/topology-builder/ui/topology-builder.css';
import './components/roundProfile/roundProfileEditor.css';
import './styles/components/buttons.css';
import './styles/components/sp-buttons.css';
import './styles/components/forms.css';
import './styles/components/switch.css';
import './styles/components/ui.css';

// Notes toolbar (rich text editor toolbar)
import './components/notes-toolbar/notesToolbar.css';
export { notesToolbar, updateToolbarState, updateHeadingSelect } from './components/notes-toolbar/notesToolbar';
export type { NotesToolbarOptions } from './components/notes-toolbar/notesToolbar';

// Notes editor — Tiptap-based wiring on top of notesToolbar. Lifted from TMX
// 2026-05-26 so TMX and AMS console share one implementation.
export { createNotesEditor } from './components/editor/notesEditor';
export type { NotesEditorOptions, NotesEditorHandle } from './components/editor/notesEditor';

// Tippy.js popover (CSS bundled in courthive-components.css)
import './styles/tippy.css';
import './styles/tipster.css';
export { tipster, destroyTipster } from './components/popover/tipster';

// Court/field SVG factories + sport-resolution helpers
import './components/courts/courts.css';
export {
  tennisCourt,
  basketballCourt,
  baseballDiamond,
  hockeyRink,
  pickleballCourt,
  badmintonCourt,
  padelCourt,
  createCourtSvg,
  resolveCourtSport,
  sportFromMatchUpFormat,
  COURT_SVG_RESOURCE_SUB_TYPE
} from './components/courts';
export type { CourtSport } from './components/courts';

// Card helpers (shared by tournament-card, event-card, venue-card)
export {
  formatAddress,
  formatVenueLocation,
  formatDateRange,
  extractImageURL,
  extractCourtSvgSport,
  buildCardSkeleton
} from './helpers/cards';
export type { CardAddress, CardOnlineResource, CardVenueLike, CardSkeletonConfig } from './helpers/cards';

// Tournament Card — card-grid renderer for tournament listings
import './components/tournament-card/tournament-card.css';
export {
  buildTournamentCard,
  buildSkeletonCard,
  mapTournamentToCardData,
  resolveTournamentStatus,
  formatFeeRange,
  DEFAULT_TOURNAMENT_CARD_CONFIG,
  mergeTournamentCardConfig
} from './components/tournament-card';
export type {
  MapTournamentOptions,
  StatusResolverInput,
  TournamentCardCallbacks,
  TournamentCardConfig,
  TournamentCardCornerField,
  TournamentCardData,
  TournamentCardField,
  TournamentEntryFee,
  TournamentStatusKind,
  TournamentStatusPill
} from './components/tournament-card';

// Venue Card — card-grid renderer for tournament venues
import './components/venue-card/venue-card.css';
export {
  buildVenueCard,
  buildVenueSkeletonCard,
  mapVenueToCardData,
  DEFAULT_VENUE_CARD_CONFIG,
  mergeVenueCardConfig
} from './components/venue-card';
export type {
  MapVenueOptions,
  VenueCardCallbacks,
  VenueCardConfig,
  VenueCardCornerField,
  VenueCardData,
  VenueCardField
} from './components/venue-card';

// Court Card — card-grid renderer for venue courts
import './components/court-card/court-card.css';
export {
  buildCourtCard,
  buildCourtSkeletonCard,
  mapCourtToCardData,
  DEFAULT_COURT_CARD_CONFIG,
  mergeCourtCardConfig
} from './components/court-card';
export type {
  CourtCardCallbacks,
  CourtCardConfig,
  CourtCardCornerField,
  CourtCardData,
  CourtCardField,
  MapCourtOptions
} from './components/court-card';

// Court Layout — a venue's courts as an ordered, grouped grid (schematic, not a map)
import './components/court-layout/court-layout.css';
export {
  buildCourtLayout,
  cellCardConfig,
  groupCourts,
  settingOf,
  summarizeCourts,
  surfaceOf,
  DEFAULT_COURT_LAYOUT_CONFIG,
  mergeCourtLayoutConfig
} from './components/court-layout';
export type {
  CourtGroup,
  CourtLayoutCallbacks,
  CourtLayoutConfig,
  CourtLayoutCourt,
  CourtLayoutData,
  CourtLayoutGrouping
} from './components/court-layout';

// Venue Locator — one venue on a Leaflet map, with its courts listed beside it.
// `leaflet` is an OPTIONAL peerDependency, dynamically imported; hosts that render this component
// install it (plus 'leaflet/dist/leaflet.css'). Without it the component degrades to header + courts.
import './components/venue-locator/venue-locator.css';
export {
  buildVenueLocator,
  destroyVenueLocator,
  describeCourt,
  hasVenueGeo,
  sortVenueCourts,
  mapVenueToLocatorData,
  DEFAULT_VENUE_LOCATOR_CONFIG,
  mergeVenueLocatorConfig
} from './components/venue-locator';
export type {
  VenueLocatorCallbacks,
  VenueLocatorConfig,
  VenueLocatorCourt,
  VenueLocatorData,
  VenueLocatorLayout,
  VenueLocatorTileLayer,
  VenueLocatorView
} from './components/venue-locator';

// Time Zone Picker — find a zone by city, name, country or offset, or on a world map; the value is the IANA id.
// The map data loads on first use. Also a form field: `renderField({ field, timeZone: true })`.
export {
  createTimeZonePicker,
  buildTimeZoneOptions,
  formatOffset,
  isValidTimeZone,
  runtimeTimeZones,
  searchTimeZones,
  timeZoneDisplay
} from './components/timezone-picker';
export type {
  TimeZoneOption,
  TimeZonePicker,
  TimeZonePickerLabels,
  TimeZonePickerOptions
} from './components/timezone-picker';

// Team Card — header-style card primitive for a TEAM participant
import './components/team-card/team-card.css';
export { buildTeamCard } from './components/team-card';
export type { TeamCardCallbacks, TeamCardData } from './components/team-card';

// Competitiveness — segmented bar + donut showing competitiveness distribution
import './components/competitivenessBar/competitiveness-bar.css';
import './components/competitivenessBar/competitiveness-donut.css';
export {
  buildCompetitivenessBar,
  buildCompetitivenessDonut,
  aggregateCompetitiveness,
  totalBuckets,
  COMPETITIVENESS_BUCKETS
} from './components/competitivenessBar';
export type {
  BuildCompetitivenessBarResult,
  BuildCompetitivenessDonutResult,
  CompetitivenessBucket,
  CompetitivenessBuckets
} from './components/competitivenessBar';

// Segmented Bar — generic clickable segmented bar (Today-view + other summaries)
import './components/segmentedBar/segmented-bar.css';
export { buildSegmentedBar } from './components/segmentedBar';
export type { SegmentDef, BuildSegmentedBarOptions, BuildSegmentedBarResult } from './components/segmentedBar';

// Draw Card — card-grid renderer for the per-event draws list
import './components/draw-card/draw-card.css';
export {
  buildDrawCard,
  buildDrawSkeletonCard,
  mapDrawDefinitionToCardData,
  DEFAULT_DRAW_CARD_CONFIG,
  mergeDrawCardConfig
} from './components/draw-card';
export type {
  DrawCardCallbacks,
  DrawCardConfig,
  DrawCardCornerField,
  DrawCardData,
  DrawCardField,
  DrawMatchUpCounts,
  DrawStatusKind,
  DrawStatusPill,
  MapDrawOptions
} from './components/draw-card';

// Event Card — card-grid renderer for tournament events
import './components/event-card/event-card.css';
export {
  buildEventCard,
  buildEventSkeletonCard,
  mapEventToCardData,
  resolveEventStatus,
  DEFAULT_EVENT_CARD_CONFIG,
  EVENT_CARD_LIGHT_MODE_THRESHOLD,
  mergeEventCardConfig
} from './components/event-card';
export type {
  EventCardCallbacks,
  EventCardConfig,
  EventCardCornerField,
  EventCardData,
  EventCardField,
  EventGenderKind,
  EventMatchUpCounts,
  EventStatusKind,
  EventStatusPill,
  EventStatusResolverInput,
  EventTypeKind,
  MapEventOptions
} from './components/event-card';

// HiveID Login — public-side signup / verify / magic-link UI
import './components/hive-id-login/hive-id-login.css';
export {
  buildHiveIDLogin,
  completeMagicLink,
  consumeMagicLink,
  isExistingUserConflict,
  requestMagicLink,
  signup,
  verifyExisting
} from './components/hive-id-login';
export type {
  CachedPersonFields,
  HiveIDAuthenticatedDetail,
  HiveIDClientError,
  HiveIDFederationId,
  HiveIDLoginConfig,
  HiveIDLoginShell,
  HiveIDMode,
  MagicLinkConsumeRequest,
  MagicLinkConsumeResponse,
  MagicLinkRequest,
  MagicLinkResponse,
  SignupCandidate,
  SignupRequest,
  SignupResolved,
  SignupResponse,
  VerifyExistingRequest,
  VerifyExistingResponse
} from './components/hive-id-login';

// Version API
export { courthiveComponentsVersion } from './version';

// Constants
export { MATCH_FORMATS } from './constants/matchUpFormats';
export type { MatchUpFormatCode } from './constants/matchUpFormats';

// Form renderers (import styles first)
import './components/forms/styles';
export { renderButtons } from './components/forms/renderButtons';
export { renderField, renderOptions } from './components/forms/renderField';
export { renderForm } from './components/forms/renderForm';
export type { RenderFormOptions } from './components/forms/renderForm';
export { renderMenu } from './components/forms/renderMenu';
export { validator } from './components/forms/renderValidator';

// Form validators
export * as validators from './validators';

// State management
export { DrawStateManager } from './helpers/drawStateManager';
export { escapeHtml } from './helpers/escapeHtml';
export type {
  DrawStateAdapter,
  DrawAssignmentMethod,
  DrawAssignmentParams,
  DrawAssignmentResult
} from './helpers/drawStateManager';
export type { RenderCallback } from './helpers/drawStateManager';

// Search input helper — adds a consistent (x) clear button to bare <input>
// search fields. Used by the scheduling-profile and schedule-page catalogs
// internally; exported so TMX and other consumers can match the styling on
// inputs that don't go through controlBar.
export { wrapSearchWithClear, syncClearVisibility } from './helpers/searchClearButton';

// Burst Chart — D3v7 Sunburst Tournament Visualization
export { burstChart } from './components/burstChart/burstChart';
export type {
  SunburstDrawData,
  SunburstMatchUp,
  SunburstSide,
  SegmentData,
  BurstColorMode,
  BurstChartEventHandlers,
  BurstChartOptions,
  BurstChartInstance
} from './components/burstChart/burstChart';
export {
  fromFactoryDrawData,
  fromLegacyDraw,
  pickProgressionStructure
} from './components/burstChart/matchUpTransform';
export {
  competitivenessColor,
  getCompetitivenessBand,
  COMPETITIVENESS_COLORS,
  NEUTRAL_SEGMENT_COLOR,
  DEFAULT_COMPETITIVE_BANDS,
  getCompetitivenessFromScoreString
} from './components/burstChart/competitiveness';
export type { CompetitiveBands } from './components/burstChart/competitiveness';

// Rating Distribution Chart — histogram + donut visualization for the format wizard
// (data shape comes from competition-factory: RatingDistributionStats / DistributionBin)
export { buildRatingDistributionChart } from './components/ratingDistributionChart';
export { buildLadderChart } from './components/ladderChart';
export type {
  LadderChartConfig,
  LadderChartDatum,
  LadderChartInstance,
  LadderChartMargins
} from './components/ladderChart';
export type { RatingDistributionChartOptions, RatingDistributionChartMode } from './components/ratingDistributionChart';

// Pressure Chart — projected vs actual path difficulty across the rounds.
// `getProjectedPressure` is pure and dependency-light on purpose: it is a
// candidate for promotion into competition-factory.
import './components/pressureChart/pressure-chart.css';
export {
  buildPressureSmallMultiples,
  buildPathDifficultyBar,
  resolveParticipantRating,
  buildPressureSeries,
  getProjectedPressure,
  buildPressureChart,
  buildPressureTable,
  getActualPressure,
  byPathDifficulty,
  winProbability,
  sharedYDomain,
  ratingToElo,
  PRESSURE_UNSUPPORTED
} from './components/pressureChart';
export type {
  ParticipantPressureProjection,
  PressureSmallMultiplesOptions,
  GetProjectedPressureParams,
  ParticipantActualPressure,
  PressureUnsupportedReason,
  ProjectedPressureResult,
  PathDifficultyBarOptions,
  ProjectedRoundPressure,
  PressureChartOptions,
  ActualRoundPressure,
  PressureSeriesPoint,
  PossibleOpponent,
  PressureSeries,
  ResolvedRating
} from './components/pressureChart';

// Pressure Horizon — a SECOND, independent take on the same `PressureSeries`.
// The pressure chart is the detail view (one participant, a real y-axis); the
// horizon is the density view (one 16px row per participant, magnitude folded
// into colour bands so a whole draw stacks on one screen). Both ship; neither
// replaces the other. `buildDrawOrderGame` is the gamified surface: the stack
// shuffled and anonymised, drag to rebuild the real draw order.
import './components/pressureHorizon/pressure-horizon.css';
export {
  buildHorizonRibbonSvg,
  resolveHorizonDomain,
  buildPressureHorizon,
  INNER_QUANTILES,
  HORIZON_VARIANT,
  weightedQuantile,
  opponentSpread,
  createDrawOrderGame,
  maxDisplacementFor,
  reshuffleDrawOrder,
  buildDrawOrderGame,
  buildHorizonRowSvg,
  MIN_HORIZON_DOMAIN,
  HORIZON_DIRECTION,
  buildHorizonRows,
  shuffleDeranged,
  shuffleWithSeed,
  revealDrawOrder,
  scoreDrawOrder,
  HORIZON_SOURCE,
  HORIZON_ORDER,
  blockLevels,
  swapSlots,
  moveSlot
} from './components/pressureHorizon';
export type {
  PressureHorizonInstance,
  BuildHorizonRowsParams,
  HorizonRibbonOptions,
  OpponentSpread,
  HorizonVariant,
  HorizonSpread,
  PressureHorizonOptions,
  DrawOrderGameInstance,
  DrawOrderGameOptions,
  DrawOrderGameState,
  HorizonRowsResult,
  HorizonRowOptions,
  HorizonDirection,
  BlockLevelScore,
  DrawOrderScore,
  HorizonSource,
  HorizonLayer,
  HorizonOrder,
  HorizonCell,
  SlotResult,
  HorizonRow
} from './components/pressureHorizon';

// Control Bar (CSS bundled in courthive-components.css)
import './components/controlBar/controlBar.css';
export { controlBar } from './components/controlBar/controlBar';
export { toggleOverlay } from './components/controlBar/toggleOverlay';

// Buttons
export { dropDownButton } from './components/button/dropDownButton';
export { barButton } from './components/button/barButton';

// Select Item modal
export { selectItem } from './components/modal/selectItem';
export type { SelectItemParams, SelectItemOption } from './components/modal/selectItem';

// Scheduling Profile Builder
export {
  SchedulingProfileControl,
  ProfileStore,
  createSchedulingProfile,
  validateProfile,
  buildIssueIndex,
  applyDropCommit,
  filterCatalog,
  groupCatalog,
  getPlannedRoundKeys,
  getPlacedRoundKeys,
  roundPlaysOnDate,
  countNotPlayingRounds,
  getVenueRounds,
  getRoundAt,
  findIssuesForLocator,
  maxSeverity,
  buildDateStrip,
  buildVenueBoard,
  buildRoundCatalog,
  buildIssuesPanel,
  buildRoundCard,
  createCardPopoverManager,
  buildSchedulingProfileLayout
} from './components/scheduling-profile';

// Availability Grid
import './components/availability-grid/ui/styles.css';
export { createAvailabilityGrid, AvailabilityGrid, showCourtAvailabilityModal } from './components/availability-grid';
export type { AvailabilityGridConfig, AvailabilityGridLabels } from './components/availability-grid';

// Topology Builder
export {
  TopologyBuilderControl,
  TopologyStore,
  topologyToDrawOptions,
  validateTopology,
  generatePreviewMatchUps,
  standardTemplates,
  playoffOffersFromProfile,
  playoffOffersByStructure,
  playoffGenerationParams,
  journeyStepsFromMatchUps,
  offerStructureName,
  canAddVoluntaryConsolation,
  buildTopologyCanvas,
  buildStructureCard,
  getPortPosition,
  buildNodeEditor,
  buildEdgeEditor,
  buildToolbar,
  buildTopologyBuilderLayout,
  defaultQualifiers,
  eliminationQualifierCounts,
  eliminationQualifyingShape,
  qualifierCounts,
  depthLabel,
  qualifyingChains,
  qualifyingPaths,
  qualifyingBands,
  qualifyingPools,
  qualifyingSlots,
  assignQualifyingBands,
  routesQualifying,
  lateEntry,
  lateEntryText,
  eliminationRounds,
  feedRoundsProfileOf
} from './components/topology-builder';
export type {
  TopologyNode,
  TopologyEdge,
  TopologyState,
  TopologyChangeListener,
  TopologyBuilderConfig,
  TopologyMode,
  PlayoffOffer,
  AvailablePlayoffProfile,
  PlayoffGenerationParams,
  OfferDrawDefinition,
  DrawFit,
  StructureFit,
  FitStatus,
  FitProposal,
  FitLedgerStage,
  JourneyStep,
  JourneyParticipant,
  JourneyHost,
  JourneyMatchUp,
  TopologyTemplate,
  DrawOptionsResult,
  QualifyingDistribution,
  ValidationError,
  QualifyingBand,
  QualifyingChain,
  QualifyingPath,
  QualifyingSlot,
  QualifyingPathAssignment,
  LateEntry,
  LateEntryRound
} from './components/topology-builder';

export type {
  SchedulingProfile,
  ScheduleDay,
  VenueSchedule,
  RoundProfile,
  RoundSegment,
  VenueInfo,
  CatalogRoundItem,
  CatalogGroupBy,
  RoundKey,
  RoundLocator,
  DragPayload,
  DropTarget,
  DropResult,
  Severity,
  ValidationCode,
  FixAction,
  ValidationResult,
  IssueIndex,
  ProfileStoreState,
  SchedulingProfileConfig,
  AvailabilityAdapter,
  DemandAdapter,
  DependencyAdapter,
  FilterCatalogOptions,
  UIPanel
} from './components/scheduling-profile';

// Schedule Page
import './components/schedule-page/ui/schedule-page.css';
export {
  SchedulePageControl,
  SchedulePageStore,
  createSchedulePage,
  filterMatchUpCatalog,
  groupMatchUpCatalog,
  visibleCatalogGroups,
  allCatalogGroupsCollapsed,
  computeBaseRoundByEvent,
  sharedGender,
  isCompletedStatus,
  catalogTimeBlock,
  reorderCatalogTimeBlock,
  buildScheduleIssueIndex,
  matchUpLabel,
  participantLabel,
  matchUpSearchKey,
  memberNamesLabel,
  buildScheduleDateStrip,
  buildScheduleIssuesPanel,
  buildMatchUpCatalog,
  attachCatalogReorder,
  buildMatchUpCard,
  setCardTimeLate,
  applyRelatedHighlight,
  clearRelatedHighlight,
  RELATED_HIGHLIGHT,
  buildScheduleInspectorPanel,
  buildCourtGridSlot,
  buildSchedulePageLayout,
  buildScheduleGridCell,
  mapMatchUpToCellData,
  DEFAULT_SCHEDULE_CELL_CONFIG,
  defaultScheduleCellLayout,
  scheduleCellState,
  sideSetScores,
  DEFAULT_LAYOUT_LABELS,
  LAYOUT_COURT_LIMIT,
  activateScheduleCellTypeAhead,
  buildActiveStripPanel,
  createProgressBar,
  clampProgress,
  computeActiveStrip,
  computeActiveStripCell,
  computeReschedulePlacements,
  computeDueMatchUpIds,
  commitmentOf,
  venueClockHHMM
} from './components/schedule-page';

export type {
  CatalogPlacement,
  InspectorPlacement,
  InspectorGeometry,
  CatalogMatchUpItem,
  CatalogFilters,
  MatchUpSide,
  ScheduleDate,
  ScheduleIssue,
  ScheduleIssueSeverity,
  ScheduleIssueIndex,
  ScheduleIssueCounts,
  MatchUpCatalogGroupBy,
  ScheduledBehavior,
  SchedulingMode,
  PendingScheduleAction,
  CatalogMatchUpDragPayload,
  CatalogReorderChange,
  CatalogReorderMove,
  CatalogReorderHandle,
  CatalogReorderOptions,
  GridMatchUpDragPayload,
  SchedulePageDragPayload,
  SchedulePageConfig,
  SchedulePageCatalogState,
  SchedulePageState,
  SchedulePageChangeListener,
  ScheduleCellConfig,
  ScheduleCellLayout,
  ScheduleCellLayoutLabels,
  ScheduleCellSet,
  ScheduleCellState,
  SideSetScore,
  ScheduleCellField,
  ParticipantDisplayConfig,
  ScheduleCellData,
  ScheduleCellSide,
  ScheduleCellTypeAheadOptions,
  ScheduleInspectorPanelOptions,
  CardTimeStatus,
  CardTimeLate,
  MatchUpCardCallbacks,
  MatchUpCardOptions,
  ActiveStripPanel,
  ActiveStripPanelCallbacks,
  ActiveStripPanelData,
  ActiveStripPanelOptions,
  ProgressBasis,
  ProgressValue,
  ActiveStripCourtMeta,
  ActiveStripCourtBlock,
  ActiveStripUpcomingBlock,
  ActiveStripCell,
  ActiveStripCellState,
  ActiveStripGrid,
  ActiveStripGridMatchUp,
  RescheduleCandidate,
  ReschedulePlacement,
  TimeCommitment
} from './components/schedule-page';

// Composition Editor
export { createCompositionEditor } from './components/composition-editor/compositionEditor';
export { CompositionEditorStore } from './components/composition-editor/compositionEditorStore';
export type {
  CompositionEditorConfig,
  SavedComposition,
  CompositionEditorState,
  CompositionEditorListener,
  SectionId as CompositionEditorSectionId,
  EditorPanel as CompositionEditorPanel
} from './components/composition-editor/compositionEditorTypes';

// Print Composition Editor (pdf-factory CompositionConfig — distinct from
// the matchUp-visualization Composition above)
export { createPrintCompositionEditor } from './components/print-composition-editor/printCompositionEditor';
export type {
  PrintCompositionConfig,
  PrintCompositionEditorConfig,
  PrintCompositionEditorHandle,
  PrintType,
  HeaderLayout as PrintHeaderLayout,
  FooterLayout as PrintFooterLayout,
  PageSize as PrintPageSize,
  PageOrientation as PrintPageOrientation
} from './components/print-composition-editor/printCompositionEditorTypes';

// Team Scorecard
import './components/scorecard/scorecard.css';
export {
  renderScorecard,
  renderTeamVsHeader,
  updateTieScore,
  renderCollectionCard,
  createFinishingOrderState,
  playedToResult,
  createTeamScoreOverride,
  DECISION_METHODS,
  dualIssues,
  issueMessage,
  lineIssues,
  homeSideStates,
  createHomeDraft
} from './components/scorecard';
export type {
  ScorecardOptions,
  TeamVsOptions,
  ScorecardLabels,
  CollectionCardOptions,
  FinishingOrderEntryOptions,
  FinishingOrderEntry,
  FinishingOrderLine,
  FinishingOrderState,
  IssueAction,
  ScorecardIssue,
  DecisionMethod,
  TeamScore,
  TeamScoreOptions,
  TeamScoreOverride,
  HomeSideState,
  ScorecardHomeOptions,
  HomeSaveResult,
  HomeChange,
  HomeDraft,
  HomeShown
} from './components/scorecard';

// Inline Scoring
import './components/inline-scoring/inline-scoring.css';
export {
  InlineScoringManager,
  renderInlineMatchUp,
  sideParticipantName,
  isScorable,
  engineToMatchUp,
  createInlineScoringFooter
} from './components/inline-scoring';
export type {
  InlineScoringMode,
  InlineScoringConfig,
  InlineScoringCallbacks,
  InlineScoringEngineState
} from './components/inline-scoring';

// Interactive Scoring Shell (courthive-public Phase 2)
import './components/interactive-scoring/interactive-scoring.css';
export { buildInteractiveScoringShell } from './components/interactive-scoring';
export type {
  InteractiveScoringShell,
  InteractiveScoringShellConfig,
  StateChangedDetail
} from './components/interactive-scoring';

// Policy Catalog
import './components/policy-catalog/ui/policy-catalog.css';
import './components/policy-catalog/editors/scheduling/scheduling-editor.css';
import './components/policy-catalog/editors/privacy/privacy-editor.css';
export {
  PolicyCatalogControl,
  PolicyCatalogStore,
  createPolicyCatalog,
  filterPolicyCatalog,
  groupPolicyCatalog,
  POLICY_TYPE_METADATA,
  POLICY_TYPE_GROUPS,
  getPolicyTypeMeta,
  buildPolicyCatalogPanel,
  buildEditorShell,
  buildPolicyCatalogLayout,
  buildJsonEditor,
  // Scheduling Editor (standalone)
  SchedulingEditorControl,
  createSchedulingEditor,
  SchedulingEditorStore,
  validateSchedulingPolicy,
  formatCodeLabel,
  emptySchedulingPolicy,
  buildSchedulingEditorPanel
} from './components/policy-catalog';

export type {
  PolicyCatalogItem,
  PolicyCatalogState,
  PolicyCatalogChangeListener,
  PolicyCatalogConfig,
  PolicyEditorInstance,
  PolicyEditorPlugin,
  PolicySource,
  PolicyTypeGroup,
  PolicyTypeMeta,
  CatalogGroupBy as PolicyCatalogGroupBy,
  SchedulingPolicyData,
  SchedulingEditorState,
  SchedulingEditorSection,
  SchedulingEditorChangeListener,
  SchedulingEditorConfig,
  SchedulingValidationResult,
  ValidationSeverity as SchedulingValidationSeverity,
  MinutesEntry,
  AverageTimeEntry,
  RecoveryTimeEntry,
  MatchUpAverageTime,
  MatchUpRecoveryTime
} from './components/policy-catalog';

// Color palettes: one light and one dark palette per user, selected with `data-palette` on <html>
export {
  THEME_PALETTES,
  DEFAULT_DARK_PALETTE,
  DEFAULT_LIGHT_PALETTE,
  applyThemePalette,
  getThemePalettes,
  defaultThemePalette,
  resolveThemePalette
} from './theme/palettes';
export type { ThemeMode, ThemePalette } from './theme/palettes';

export { createDisplaySettings } from './components/display-settings/createDisplaySettings';
export { openDisplaySettingsDialog } from './components/display-settings/openDisplaySettingsDialog';
export type {
  DisplaySettingsConfig,
  DisplaySettingsDialogConfig,
  DisplaySettingsLabels,
  DisplaySettingsMode,
  DisplaySettingsPreset
} from './components/display-settings/displaySettingsTypes';
import './components/display-settings/display-settings.css';

// CODES TEAM palettes and their selected display colors
export {
  TEAM_COLOR_ROLES,
  TEAM_RENDERERS,
  normalizeTeamPresentation,
  normalizeTeamPalette,
  resolveTeamColors,
  readableTeamText,
  teamContrastRatio,
  teamRoleStyles
} from './components/scorecard/teamPalette';
export type { TeamColors, TeamPaletteColor } from './types';

export { renderTeamColorsEditor } from './components/team-display/teamColorsEditor';
export { renderTeamPresentationEditor } from './components/team-display/teamPresentationEditor';

// Queue board — the day's matchUps in three columns (Waiting, On court, Completed): a pure model and its board
import './components/queue-board/queue-board.css';
export {
  buildQueueModel,
  createQueueBoard,
  buildQueueCard,
  queueMoveChange,
  queueStateOf,
  queueMatchUps,
  queueLabels,
  decidedSets,
  moveActions,
  groupByCourt,
  projectedOrder,
  settleFinishingOrder,
  sortCompleted,
  compareCompetitiveness,
  DEFAULT_QUEUE_LABELS,
  WAITING_SORTS,
  ON_COURT_SORTS,
  COMPLETED_SORTS,
  UNASSIGNED_GROUP,
  ALL_GROUP
} from './components/queue-board';
export type {
  QueueAction,
  QueueActionHandler,
  QueueActionKind,
  QueueBoard,
  QueueBoardHandle,
  QueueBoardLabels,
  QueueBoardOptions,
  QueueCard,
  QueueCardOptions,
  QueueCardProgress,
  QueueCardSide,
  QueueCardState,
  QueueColumn,
  QueueColumnKey,
  QueueGroup,
  QueueModelInputs,
  QueueModelResult,
  QueueMoveDirection,
  QueuePanelSide,
  QueueProgressRenderer,
  QueueProjection,
  QueueSort,
  QueueSorts,
  CompletedSort,
  FinishingOrderMemory,
  OnCourtSort,
  WaitingSort
} from './components/queue-board';
