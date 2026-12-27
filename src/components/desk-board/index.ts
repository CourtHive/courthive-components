/**
 * Desk board — public API: the model (pure) and the board (DOM).
 */
import './desk-board.css';

export {
  buildDeskModel,
  deskStateOf,
  deskMatchUps,
  decidedSets,
  moveActions,
  groupByCourt,
  projectedOrder,
  settleFinishingOrder,
  sortCompleted,
  compareCompetitiveness,
  QUEUE_SORTS,
  ON_COURT_SORTS,
  COMPLETED_SORTS,
  UNASSIGNED_GROUP,
  ALL_GROUP
} from './deskModel';
export { deskMoveChange } from './deskReorder';
export { createDeskBoard } from './createDeskBoard';
export { buildDeskCard } from './deskCard';
export { DEFAULT_DESK_LABELS, deskLabels } from './deskLabels';

export type { DeskModelInputs, DeskModelResult } from './deskModel';
export type { DeskMoveDirection } from './deskReorder';
export type { DeskBoardOptions, DeskBoardHandle, DeskPanelSide } from './createDeskBoard';
export type { DeskActionHandler, DeskProgressRenderer, DeskCardOptions } from './deskCard';
export type { DeskBoardLabels } from './deskLabels';
export type {
  DeskAction,
  DeskActionKind,
  DeskBoard,
  DeskCard,
  DeskCardProgress,
  DeskCardSide,
  DeskCardState,
  DeskColumn,
  DeskColumnKey,
  DeskGroup,
  DeskProjection,
  DeskSort,
  DeskSorts,
  CompletedSort,
  FinishingOrderMemory,
  OnCourtSort,
  QueueSort
} from './types';
