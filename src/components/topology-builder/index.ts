/**
 * Topology Builder — Public API
 */

// Controller
export { TopologyBuilderControl } from './controller/topologyBuilderControl';

// Store
export { TopologyStore } from './engine/topologyStore';

// Domain
export { topologyToDrawOptions } from './domain/topologyToDrawOptions';
export type { DrawOptionsResult, QualifyingDistribution } from './domain/topologyToDrawOptions';
export { generateDrawFromTopology } from './domain/generateDrawFromTopology';
export type { GenerationOptions, GenerationResult, StructureInfo } from './domain/generateDrawFromTopology';
export { validateTopology } from './domain/topologyValidator';
export type { ValidationError } from './domain/topologyValidator';
export { generatePreviewMatchUps } from './domain/previewGenerator';
export { getPlayoffProfiles, clearPlayoffProfilesCache } from './domain/playoffProfilesCache';
export type { PlayoffProfiles, PlayoffRoundRange, PlayoffFinishingPositionRange } from './domain/playoffProfilesCache';
export { standardTemplates } from './domain/templates';
export {
  playoffOffersFromProfile,
  playoffOffersByStructure,
  playoffGenerationParams,
  offerStructureName,
  canAddVoluntaryConsolation
} from './domain/playoffOffers';
export type { AvailablePlayoffProfile, PlayoffGenerationParams, OfferDrawDefinition } from './domain/playoffOffers';
export { fitByNode, ledgerText, fitSentence } from './domain/drawFit';
export {
  defaultQualifiers,
  eliminationQualifierCounts,
  eliminationQualifyingShape,
  qualifierCounts
} from './domain/qualifierCounts';
export {
  assignQualifyingBands,
  depthLabel,
  qualifyingChains,
  qualifyingPaths,
  qualifyingBands,
  qualifyingPools,
  qualifyingSlots,
  routesQualifying
} from './domain/qualifyingPaths';
export type { QualifyingBand, QualifyingChain, QualifyingPath, QualifyingSlot } from './domain/qualifyingPaths';
export { lateEntry, lateEntryText } from './domain/lateEntry';
export type { LateEntry, LateEntryRound } from './domain/lateEntry';
export { eliminationRounds, feedRoundsProfileOf } from './domain/feedRounds';
export { journeySummary, journeyEdgeIds, journeyStepsFromMatchUps } from './domain/journey';
export type { JourneyMatchUp } from './domain/journey';

// UI Components (for custom layouts)
export { buildTopologyCanvas } from './ui/topologyCanvas';
export { buildStructureCard, getPortPosition, getCardWidth, getNumRounds } from './ui/structureCard';
export type { RoundAnnotation } from './ui/structureCard';
export { buildNodeEditor } from './ui/nodeEditor';
export { buildEdgeEditor } from './ui/edgeEditor';
export { buildToolbar } from './ui/toolbar';
export { buildTopologyBuilderLayout } from './ui/topologyBuilderLayout';
export { buildFooter } from './ui/footer';

// Types
export type {
  CompositionLimits,
  AcceptanceEntry,
  AcceptanceHost,
  EntryChange,
  TopologyNode,
  TopologyEdge,
  TopologyState,
  TopologyChangeListener,
  TopologyBuilderConfig,
  TopologyTemplate,
  TopologyMode,
  PlayoffOffer,
  DrawFit,
  StructureFit,
  FitStatus,
  FitProposal,
  FitLedgerStage,
  JourneyStep,
  JourneyParticipant,
  JourneyHost,
  UIPanel,
  QualifyingPathAssignment
} from './types';
