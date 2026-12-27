/**
 * Desk board — the model (pure, DOM-free).
 *
 * A day's matchUps become three columns. Each matchUp goes to exactly one, by its day state (`stateOf`): Queue holds
 * what is waiting (not ready, ready, suspended, incomplete), On court what is called or live, Completed what is
 * decided. Byes and matchUps on another date are left out. Everything an engine, a relay or the clock would answer
 * is passed in, so the tests need none of them.
 *
 * - **Queue** uses the scheduled catalog's groupings and order unchanged (`groupMatchUpCatalog`, with the caller's
 *   readiness order going in), so the Desk and the catalog agree. Move up and move down are offered within a time
 *   block, in the time grouping, as the catalog's own reorder is.
 * - **On court** is by court, or Finishing next from a finish projection (offered only when one is given). Finishing next re-sorts only when a set
 *   ends (CA, 2026-12-26): between set ends a card keeps its place and updates where it stands.
 * - **Completed** is by order of finish, by competitiveness, or by court in the order played.
 */
import { groupMatchUpCatalog } from '../schedule-page/domain/matchUpCatalogProjections';

// constants and types
import type { CatalogMatchUpItem } from '../schedule-page/types';
import type {
  CompletedSort,
  DeskAction,
  DeskBoard,
  DeskCard,
  DeskCardState,
  DeskColumn,
  DeskColumnKey,
  DeskGroup,
  DeskProjection,
  DeskSort,
  DeskSorts,
  FinishingOrderMemory,
  OnCourtSort,
  QueueSort
} from './types';

/** The catalog's own order (the scheduled catalog's grouping select). */
export const QUEUE_SORTS: QueueSort[] = ['time', 'event', 'draw', 'round', 'structure', 'status'];
export const ON_COURT_SORTS: OnCourtSort[] = ['court', 'finishingNext'];
export const COMPLETED_SORTS: CompletedSort[] = ['finish', 'competitiveness', 'court'];

/** The group of matchUps with no court: listed after every court. */
export const UNASSIGNED_GROUP = 'unassigned';
/** An ungrouped list's one group. */
export const ALL_GROUP = 'all';

const COLUMN_OF: Record<DeskCardState, DeskColumnKey> = {
  notReady: 'queue',
  readyToScore: 'queue',
  suspended: 'queue',
  incomplete: 'queue',
  called: 'onCourt',
  live: 'onCourt',
  complete: 'completed'
};

const DECIDED_WITHOUT_WINNER = new Set(['DOUBLE_WALKOVER', 'DOUBLE_DEFAULT', 'CANCELLED', 'ABANDONED']);
const LAST = Number.MAX_SAFE_INTEGER;

export interface DeskModelInputs {
  /** The calendar date the board shows. */
  date: string;
  /** The day's matchUps as a schedule returns them (inContext, with `schedule`). Duplicates are dropped. */
  matchUps: any[];
  sorts: DeskSorts;
  /** Courts in their natural order (the grid's column order). */
  courtIds?: string[];
  /** The catalog card a Queue matchUp becomes (the catalog's own mapping). */
  toCatalogItem: (matchUp: any) => CatalogMatchUpItem;
  /**
   * The matchUp's day state. Pass the app's own classifier so the Desk and its other day views count alike; the
   * default applies the same rules (`deskStateOf`).
   */
  stateOf?: (matchUp: any) => DeskCardState;
  /** The calendar day an ISO instant falls on, on the venue's clock. Used by the default `stateOf`. */
  dayOf?: (iso: string) => string | undefined;
  /** The Queue's matchUps in readiness order; identity when omitted. */
  orderQueue?: (matchUps: any[]) => any[];
  /** A live score to show in place of the official one. */
  liveScoreFor?: (matchUpId: string) => string | undefined;
  /** Completed sets of a matchUp, including a live score's; defaults to the official score's decided sets. */
  setsPlayedFor?: (matchUp: any) => number;
  /** The competitive band of a decided matchUp, or undefined when it has none. */
  competitivenessOf?: (matchUp: any) => { band: string; pctSpread?: number } | undefined;
  /** Finish projections by matchUpId, for Finishing next and the progress slot. */
  projections?: Record<string, DeskProjection | undefined>;
  /** The Finishing next order the previous build settled (`board.finishingOrder`). */
  finishingOrder?: FinishingOrderMemory;
  /** Whether a card offers score entry; refusals are the app's. Default: yes. */
  canScore?: (matchUp: any) => boolean;
  /** Whether a waiting matchUp with a court can be called. Default: when it is ready. */
  canCall?: (matchUp: any) => boolean;
}

export interface DeskModelResult extends DeskBoard {
  /** Hold this and pass it back as `finishingOrder` on the next build. */
  finishingOrder?: FinishingOrderMemory;
}

// ── Day state ──────────────────────────────────────────────────────────────────────────────────────────────────────

const isoDay = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : undefined);

/**
 * The day state of a schedule matchUp. Precedence: complete, incomplete, suspended, live, called, ready, not ready.
 * A call belongs to today only when it was made on the day the matchUp is scheduled, read on `dayOf`'s clock: a call
 * survives a reschedule as a record, and a call from an earlier day does not put a match on court today.
 */
export function deskStateOf(matchUp: any, dayOf: (iso: string) => string | undefined = isoDay): DeskCardState {
  const status = matchUp?.matchUpStatus;
  if (matchUp?.winningSide || DECIDED_WITHOUT_WINNER.has(status)) return 'complete';
  if (status === 'INCOMPLETE') return 'incomplete';
  if (status === 'SUSPENDED') return 'suspended';
  if (status === 'IN_PROGRESS' || (matchUp?.score?.scoreStringSide1 && !matchUp?.winningSide)) return 'live';
  if (!matchUp?.readyToScore) return 'notReady';
  const calledAt = matchUp.schedule?.calledAt;
  const scheduledDate = matchUp.schedule?.scheduledDate;
  const calledToday = !!calledAt && (!scheduledDate || dayOf(calledAt) === scheduledDate);
  return calledToday ? 'called' : 'readyToScore';
}

/** The day's matchUps for the board: on `date`, no byes, each once. */
export function deskMatchUps(matchUps: any[], date: string): any[] {
  const seen = new Set<string>();
  return (matchUps ?? []).filter((matchUp) => {
    if (!matchUp?.matchUpId || seen.has(matchUp.matchUpId)) return false;
    if (matchUp.matchUpStatus === 'BYE' || matchUp.schedule?.scheduledDate !== date) return false;
    seen.add(matchUp.matchUpId);
    return true;
  });
}

/** Completed sets of a matchUp's official score. */
export function decidedSets(matchUp: any): number {
  return (matchUp?.score?.sets ?? []).filter((set: any) => set?.winningSide).length;
}

type Entry = { matchUp: any; state: DeskCardState };

function classify(matchUps: any[], inputs: DeskModelInputs): Map<DeskColumnKey, Entry[]> {
  const stateOf = inputs.stateOf ?? ((matchUp: any) => deskStateOf(matchUp, inputs.dayOf));
  const columns = new Map<DeskColumnKey, Entry[]>([
    ['queue', []],
    ['onCourt', []],
    ['completed', []]
  ]);
  for (const matchUp of matchUps) {
    const state = stateOf(matchUp);
    columns.get(COLUMN_OF[state])?.push({ matchUp, state });
  }
  return columns;
}

// ── Cards ──────────────────────────────────────────────────────────────────────────────────────────────────────────

function sidesOf(matchUp: any): DeskCard['sides'] {
  return (matchUp.sides ?? []).map((side: any, index: number) => ({
    participantId: side?.participantId ?? side?.participant?.participantId,
    label: side?.participant?.participantName ?? side?.participantName ?? '',
    seed: side?.seedValue ?? side?.seedNumber,
    winner: !!matchUp.winningSide && matchUp.winningSide === (side?.sideNumber ?? index + 1)
  }));
}

function cardOf(entry: Entry, inputs: DeskModelInputs, actions: DeskAction[]): DeskCard {
  const { matchUp, state } = entry;
  const schedule = matchUp.schedule ?? {};
  const live = inputs.liveScoreFor?.(matchUp.matchUpId);
  const card: DeskCard = {
    matchUpId: matchUp.matchUpId,
    drawId: matchUp.drawId,
    state,
    sides: sidesOf(matchUp),
    eventName: matchUp.eventName,
    roundName: matchUp.roundName,
    courtId: schedule.courtId,
    courtName: schedule.courtName,
    courtOrder:
      schedule.courtOrder === undefined || schedule.courtOrder === '' ? undefined : Number(schedule.courtOrder),
    scheduledTime: schedule.scheduledTime,
    calledAt: schedule.calledAt,
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    score: live ?? matchUp.score?.scoreStringSide1,
    liveScore: !!live,
    matchUpStatus: matchUp.matchUpStatus,
    actions
  };
  if (state === 'complete') {
    const competitiveness = inputs.competitivenessOf?.(matchUp);
    if (competitiveness) card.competitiveness = competitiveness;
  }
  const projection = inputs.projections?.[matchUp.matchUpId];
  if (COLUMN_OF[state] === 'onCourt' && projection?.fractionComplete !== undefined) {
    card.progress = {
      fraction: Math.min(1, Math.max(0, projection.fractionComplete)),
      basis: projection.basis,
      expectedMinutesLeft: projection.expectedMinutesLeft
    };
  }
  return card;
}

const scoreAction = (matchUp: any, inputs: DeskModelInputs): DeskAction[] =>
  inputs.canScore?.(matchUp) === false ? [] : [{ kind: 'score' }];

function callAction(entry: Entry, inputs: DeskModelInputs): DeskAction[] {
  if (entry.state !== 'readyToScore' || !entry.matchUp.schedule?.courtId) return [];
  return inputs.canCall?.(entry.matchUp) === false ? [] : [{ kind: 'call' }];
}

// ── Queue ──────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Move up and move down, where the catalog's reorder works: within a time block, in the time grouping. A card at the
 * top of its block cannot move up, one at the bottom cannot move down; both are shown, disabled. A block of one, or
 * a card with no time, offers no move.
 */
export function moveActions(groupBy: QueueSort, index: number, blockSize: number, timed: boolean): DeskAction[] {
  if (groupBy !== 'time' || !timed || blockSize < 2) return [];
  return [
    { kind: 'moveUp', disabled: index === 0 },
    { kind: 'moveDown', disabled: index === blockSize - 1 }
  ];
}

function queueColumn(entries: Entry[], inputs: DeskModelInputs): DeskColumn {
  const groupBy = inputs.sorts.queue;
  const matchUps = entries.map((entry) => entry.matchUp);
  const ordered = inputs.orderQueue ? inputs.orderQueue(matchUps) : matchUps;
  const entryOf = new Map(entries.map((entry) => [entry.matchUp.matchUpId, entry]));
  const grouped = groupMatchUpCatalog(ordered.map(inputs.toCatalogItem), groupBy);
  const groups: DeskGroup[] = [...grouped].map(([key, items]) => ({
    key,
    label: key,
    cards: items.map((item, index) => {
      const entry = entryOf.get(item.matchUpId) as Entry;
      const actions = [
        ...scoreAction(entry.matchUp, inputs),
        ...callAction(entry, inputs),
        ...moveActions(groupBy, index, items.length, !!item.scheduledTime)
      ];
      return cardOf(entry, inputs, actions);
    })
  }));
  return { key: 'queue', count: entries.length, sort: groupBy, sorts: QUEUE_SORTS, groups };
}

// ── Shared ordering ────────────────────────────────────────────────────────────────────────────────────────────────

const courtRanker = (courtIds: string[] | undefined) => {
  const rank = new Map((courtIds ?? []).map((courtId, index) => [courtId, index]));
  return (courtId?: string) => (courtId && rank.has(courtId) ? (rank.get(courtId) as number) : LAST);
};

const byId = (a: DeskCard, b: DeskCard) => a.matchUpId.localeCompare(b.matchUpId);
const rowOf = (card: DeskCard) => card.courtOrder ?? LAST;

/** Missing instants sort after recorded ones, whichever the direction. */
function compareInstants(a: string | undefined, b: string | undefined, descending: boolean): number {
  if (a === b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return descending ? b.localeCompare(a) : a.localeCompare(b);
}

/** Cards grouped by court, courts in natural order, no court last; each court's cards sorted by `within`. */
export function groupByCourt(
  cards: DeskCard[],
  courtIds: string[] | undefined,
  within: (a: DeskCard, b: DeskCard) => number
): DeskGroup[] {
  const rank = courtRanker(courtIds);
  const groups = new Map<string, DeskGroup>();
  for (const card of cards) {
    const key = card.courtId ?? UNASSIGNED_GROUP;
    if (!groups.has(key)) groups.set(key, { key, label: card.courtId ? (card.courtName ?? '') : '', cards: [] });
    groups.get(key)?.cards.push(card);
  }
  for (const group of groups.values()) group.cards.sort(within);
  const rankOf = (group: DeskGroup) => (group.key === UNASSIGNED_GROUP ? LAST : rank(group.key));
  return [...groups.values()].sort((a, b) => rankOf(a) - rankOf(b) || a.label.localeCompare(b.label));
}

// ── On court ───────────────────────────────────────────────────────────────────────────────────────────────────────

/** On one court: live before called, then by row. */
const onCourtWithin = (a: DeskCard, b: DeskCard) =>
  Number(b.state === 'live') - Number(a.state === 'live') || rowOf(a) - rowOf(b) || byId(a, b);

/**
 * The projected order: the least time left first. A card with no projection follows those with one (live first),
 * and a called match with no score comes last, in the order it was called. Ties fall to the court, then the id.
 */
export function projectedOrder(cards: DeskCard[], inputs: Pick<DeskModelInputs, 'projections' | 'courtIds'>) {
  const rank = courtRanker(inputs.courtIds);
  const minutes = (card: DeskCard) => inputs.projections?.[card.matchUpId]?.expectedMinutesLeft;
  const tier = (card: DeskCard) => {
    if (minutes(card) !== undefined) return 0;
    return card.state === 'live' ? 1 : 2;
  };
  return [...cards].sort(
    (a, b) =>
      tier(a) - tier(b) ||
      (minutes(a) ?? 0) - (minutes(b) ?? 0) ||
      compareInstants(a.calledAt, b.calledAt, false) ||
      rank(a.courtId) - rank(b.courtId) ||
      byId(a, b)
  );
}

/**
 * Finishing next, steady between set ends. With no memory, or when any card still on court has completed a set since
 * the order was settled, the order is the projected one. Otherwise each card keeps its place; a card that has just
 * come on court joins after the last kept card that precedes it in the projected order, and a card that has left is
 * dropped.
 */
export function settleFinishingOrder(
  cards: DeskCard[],
  setsPlayed: Record<string, number>,
  projected: DeskCard[],
  memory?: FinishingOrderMemory
): FinishingOrderMemory {
  const ids = new Set(cards.map((card) => card.matchUpId));
  const projectedIds = projected.map((card) => card.matchUpId);
  const setEnded =
    !memory ||
    cards.some(
      (card) => card.matchUpId in memory.setsPlayed && memory.setsPlayed[card.matchUpId] !== setsPlayed[card.matchUpId]
    );
  if (setEnded) return { order: projectedIds, setsPlayed };

  const order = memory.order.filter((id) => ids.has(id));
  const kept = new Set(order);
  for (const id of projectedIds) {
    if (kept.has(id)) continue;
    const before = projectedIds.slice(0, projectedIds.indexOf(id)).filter((other) => kept.has(other));
    const at = before.length ? order.indexOf(before[before.length - 1]) + 1 : 0;
    order.splice(at, 0, id);
    kept.add(id);
  }
  return { order, setsPlayed };
}

function onCourtColumn(
  entries: Entry[],
  inputs: DeskModelInputs
): { column: DeskColumn; memory?: FinishingOrderMemory } {
  const cards = entries.map((entry) => cardOf(entry, inputs, scoreAction(entry.matchUp, inputs)));
  // Finishing next is offered only with a projection to order by: without one it would be a control that does nothing.
  const projected = !!inputs.projections;
  const sort: OnCourtSort = projected ? inputs.sorts.onCourt : 'court';
  const sorts: OnCourtSort[] = projected ? ON_COURT_SORTS : ['court'];
  const base = { key: 'onCourt' as const, count: entries.length, sort, sorts };
  if (sort !== 'finishingNext') {
    return { column: { ...base, groups: groupByCourt(cards, inputs.courtIds, onCourtWithin) } };
  }
  const setsOf = inputs.setsPlayedFor ?? decidedSets;
  const setsPlayed = Object.fromEntries(entries.map((entry) => [entry.matchUp.matchUpId, setsOf(entry.matchUp)]));
  const memory = settleFinishingOrder(cards, setsPlayed, projectedOrder(cards, inputs), inputs.finishingOrder);
  const position = new Map(memory.order.map((id, index) => [id, index]));
  const sorted = [...cards].sort((a, b) => (position.get(a.matchUpId) ?? LAST) - (position.get(b.matchUpId) ?? LAST));
  return { column: { ...base, groups: [{ key: ALL_GROUP, label: '', cards: sorted }] }, memory };
}

// ── Completed ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** Closest first (higher spread); matchUps with no band (walkovers, defaults) last, in either direction. */
export function compareCompetitiveness(a: DeskCard, b: DeskCard, reversed = false): number {
  const sa = a.competitiveness?.pctSpread;
  const sb = b.competitiveness?.pctSpread;
  if (sa === undefined || sb === undefined) return Number(sa === undefined) - Number(sb === undefined) || byId(a, b);
  return (reversed ? sa - sb : sb - sa) || byId(a, b);
}

export function sortCompleted(cards: DeskCard[], sorts: DeskSorts, courtIds?: string[]): DeskGroup[] {
  if (sorts.completed === 'court') {
    const playedOrder = (a: DeskCard, b: DeskCard) =>
      compareInstants(a.endTime, b.endTime, false) || rowOf(a) - rowOf(b) || byId(a, b);
    return groupByCourt(cards, courtIds, playedOrder);
  }
  const sorted = [...cards].sort((a, b) =>
    sorts.completed === 'competitiveness'
      ? compareCompetitiveness(a, b, sorts.completedReversed)
      : compareInstants(a.endTime, b.endTime, true) || byId(a, b)
  );
  return [{ key: ALL_GROUP, label: '', cards: sorted }];
}

function completedColumn(entries: Entry[], inputs: DeskModelInputs): DeskColumn {
  const cards = entries.map((entry) => cardOf(entry, inputs, scoreAction(entry.matchUp, inputs)));
  const groups = sortCompleted(cards, inputs.sorts, inputs.courtIds);
  const sort: DeskSort = inputs.sorts.completed;
  return { key: 'completed', count: entries.length, sort, sorts: COMPLETED_SORTS, groups };
}

/** The whole board for `inputs.date`. */
export function buildDeskModel(inputs: DeskModelInputs): DeskModelResult {
  const columns = classify(deskMatchUps(inputs.matchUps, inputs.date), inputs);
  const onCourt = onCourtColumn(columns.get('onCourt') ?? [], inputs);
  return {
    date: inputs.date,
    columns: [
      queueColumn(columns.get('queue') ?? [], inputs),
      onCourt.column,
      completedColumn(columns.get('completed') ?? [], inputs)
    ],
    finishingOrder: onCourt.memory
  };
}
