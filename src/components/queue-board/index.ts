/**
 * Queue board — public API: the model (pure) and the board (DOM).
 */
import './queue-board.css';

export {
  buildQueueModel,
  queueStateOf,
  queueMatchUps,
  decidedSets,
  moveActions,
  groupByCourt,
  projectedOrder,
  settleFinishingOrder,
  sortCompleted,
  compareCompetitiveness,
  WAITING_SORTS,
  ON_COURT_SORTS,
  COMPLETED_SORTS,
  UNASSIGNED_GROUP,
  ALL_GROUP
} from './queueModel';
export { queueMoveChange } from './queueReorder';
export { createQueueBoard } from './createQueueBoard';
export { buildQueueCard } from './queueCard';
export { DEFAULT_QUEUE_LABELS, queueLabels } from './queueLabels';

export type { QueueModelInputs, QueueModelResult } from './queueModel';
export type { QueueMoveDirection } from './queueReorder';
export type { QueueBoardOptions, QueueBoardHandle, QueuePanelSide } from './createQueueBoard';
export type { QueueActionHandler, QueueProgressRenderer, QueueCardOptions } from './queueCard';
export type { QueueBoardLabels } from './queueLabels';
export type {
  QueueAction,
  QueueActionKind,
  QueueBoard,
  QueueCard,
  QueueCardProgress,
  QueueCardSide,
  QueueCardState,
  QueueColumn,
  QueueColumnKey,
  QueueGroup,
  QueueProjection,
  QueueSort,
  QueueSorts,
  CompletedSort,
  FinishingOrderMemory,
  OnCourtSort,
  WaitingSort
} from './types';
