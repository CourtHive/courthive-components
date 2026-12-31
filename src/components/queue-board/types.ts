/**
 * Queue board — the model's types.
 *
 * The board is plain data: columns, then groups, then cards. Nothing in it is DOM, a translated string or an engine
 * call, so any client can draw it. Codes (`state`, `sort`, an action's `kind`) are localized by the board's labels;
 * labels that are data (names, event and round, court) are given as they are.
 */
import type { MatchUpCatalogGroupBy } from '../schedule-page/types';

export type QueueColumnKey = 'waiting' | 'onCourt' | 'completed';

/** A card's place in the day: the Today classifier's buckets. */
export type QueueCardState = 'notReady' | 'readyToScore' | 'suspended' | 'incomplete' | 'called' | 'live' | 'complete';

export type WaitingSort = MatchUpCatalogGroupBy;
/** `finishingNext` orders by the finish projection the caller supplies; without one it is not offered and the court order is used. */
export type OnCourtSort = 'court' | 'finishingNext';
export type CompletedSort = 'finish' | 'competitiveness' | 'court';
export type QueueSort = WaitingSort | OnCourtSort | CompletedSort;

export type QueueActionKind = 'score' | 'call' | 'court' | 'uncall' | 'moveUp' | 'moveDown';

export interface QueueAction {
  kind: QueueActionKind;
  /** Shown but not available, such as a move at a time block's edge. */
  disabled?: boolean;
}

export interface QueueCardSide {
  participantId?: string;
  label: string;
  seed?: number | string;
  /** This side won a completed match. */
  winner?: boolean;
}

/** A finish projection for one matchUp, as the caller supplies it (the factory's `projectMatchUpsFinish`). */
export interface QueueProjection {
  /** Expected minutes left; the Finishing next order. */
  expectedMinutesLeft?: number;
  /** 0–1; may go down. */
  fractionComplete?: number;
  /** What the estimate came from: `points`, `games`, `clock` or `average`. */
  basis?: string;
}

export interface QueueCardProgress {
  fraction: number;
  basis?: string;
  expectedMinutesLeft?: number;
}

export interface QueueCard {
  matchUpId: string;
  drawId: string;
  state: QueueCardState;
  sides: QueueCardSide[];
  eventName?: string;
  roundName?: string;
  courtId?: string;
  courtName?: string;
  courtOrder?: number;
  /**
   * A waiting matchUp given a court but no row: the court it goes to once that court is free and its time has come.
   */
  targetCourt?: boolean;
  /** `HH:MM`, the planned time. */
  scheduledTime?: string;
  /** ISO instants, when recorded. */
  calledAt?: string;
  startTime?: string;
  endTime?: string;
  /** Side 1's score string. */
  score?: string;
  /** The score shown is a live (unofficial) one. */
  liveScore?: boolean;
  matchUpStatus?: string;
  /** Completed matches: the competitive band, and the spread it came from (higher is closer). */
  competitiveness?: { band: string; pctSpread?: number };
  /** On court matches with a projection. */
  progress?: QueueCardProgress;
  actions: QueueAction[];
  /** The matchUp the card was built from, as given: the board draws it with the Scoreboard composition. */
  matchUp?: any;
}

export interface QueueGroup {
  /** Stable within the column: the catalog group key, a court id, `unassigned` or `all`. */
  key: string;
  /** Data, not a translation: a time, an event name, a court name. Empty for an ungrouped list or no court. */
  label: string;
  cards: QueueCard[];
}

export interface QueueColumn {
  key: QueueColumnKey;
  count: number;
  sort: QueueSort;
  sorts: QueueSort[];
  groups: QueueGroup[];
}

export interface QueueBoard {
  /** The calendar date the board shows. */
  date: string;
  columns: [QueueColumn, QueueColumn, QueueColumn];
}

export interface QueueSorts {
  waiting: WaitingSort;
  onCourt: OnCourtSort;
  completed: CompletedSort;
  /** Completed by competitiveness: least close first. */
  completedReversed?: boolean;
}

/**
 * Finishing next keeps its order between set ends (CA, 2026-12-26). The caller holds this between builds and passes
 * it back; the model returns the next one on the board.
 */
export interface FinishingOrderMemory {
  order: string[];
  /** Sets completed per matchUp when the order was last settled. */
  setsPlayed: Record<string, number>;
}
