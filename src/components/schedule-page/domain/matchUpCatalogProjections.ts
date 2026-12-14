/**
 * Schedule Page — MatchUp Catalog Projections
 *
 * Transforms matchUp catalog data into filterable, groupable items.
 * Search matches on participant names (primary), event/draw/round names.
 */

import { matchUpSearchKey } from './utils';

// constants and types
import type {
  CatalogMatchUpItem,
  CatalogFilters,
  MatchUpCatalogGroupBy,
  ScheduledBehavior,
  SchedulePageState
} from '../types';

/** MatchUp statuses that indicate the matchUp is finished. */
const COMPLETED_STATUSES = new Set([
  'COMPLETED',
  'RETIRED',
  'WALKOVER',
  'DEFAULTED',
  'DOUBLE_WALKOVER',
  'DOUBLE_DEFAULT',
  'CANCELLED',
  'ABANDONED',
  'DEAD_RUBBER'
]);

export function isCompletedStatus(status?: string): boolean {
  return !!status && COMPLETED_STATUSES.has(status);
}

export function filterMatchUpCatalog(
  catalog: CatalogMatchUpItem[],
  query: string,
  behavior: ScheduledBehavior = 'dim',
  filters?: CatalogFilters,
  showCompleted = false
): CatalogMatchUpItem[] {
  const q = query.toLowerCase().trim();

  return catalog.filter((item) => {
    if (behavior === 'hide' && item.isScheduled) return false;
    if (!showCompleted && isCompletedStatus(item.matchUpStatus)) return false;
    if (filters) {
      if (filters.eventType && item.matchUpType !== filters.eventType) return false;
      if (filters.eventName && item.eventName !== filters.eventName) return false;
      if (filters.drawName && (item.drawName ?? item.drawId) !== filters.drawName) return false;
      if (filters.gender && item.gender !== filters.gender) return false;
      if (filters.roundName && item.roundName !== filters.roundName) return false;
    }
    if (!q) return true;
    return matchUpSearchKey(item).includes(q);
  });
}

/**
 * For each event, returns the lowest `roundNumber` among items that are
 * unscheduled and not completed. Drives the round-emphasis tier on each
 * catalog card — offset 0 means "this round is what should be scheduled
 * next within its event," offset >= 1 deemphasizes future rounds.
 *
 * Computed against the FULL catalog (not the filtered set) by the catalog
 * widget's `update()` so a search / filter that narrows the visible items
 * doesn't shift the priority assignment underneath the operator.
 */
export function computeBaseRoundByEvent(catalog: CatalogMatchUpItem[]): Map<string, number> {
  const base = new Map<string, number>();
  for (const item of catalog) {
    if (item.isScheduled) continue;
    if (isCompletedStatus(item.matchUpStatus)) continue;
    const cur = base.get(item.eventId);
    if (cur === undefined || item.roundNumber < cur) base.set(item.eventId, item.roundNumber);
  }
  return base;
}

// Labels for non-MAIN stages \u2014 used as the structure-label fallback
// when the factory hasn't surfaced an explicit structureName. MAIN +
// undefined intentionally absent: those groups render as just the
// event name (no suffix).
const STAGE_LABEL: Record<string, string> = {
  CONSOLATION: 'Consolation',
  PLAYOFF: 'Playoff',
  QUALIFYING: 'Qualifying',
  ROUND_ROBIN: 'Round Robin',
  PLAY_OFF: 'Playoff',
  Q_PLAYOFF: 'Qualifying Playoff',
  COMPASS: 'Compass',
  VOLUNTARY_CONSOLATION: 'Voluntary Consolation'
};

/**
 * The time group for matchUps with no time. Not "Unscheduled" (CA 2026-12-14): the Scheduled panel groups by time
 * too, and a matchUp there is scheduled — it has a date — so "Unscheduled" inside "Scheduled" contradicted itself.
 */
const TIME_NONE = 'No time';

/**
 * Status groups, in the order a director acts on them (CA 2026-12-14, Battle of Boca): a match stopped part-way
 * and waiting to be put back on court first, then the rest of what is under way, then what has not started, then
 * what is done. Every completed status shares one group: the catalog shows them only with "show completed" on,
 * and then only to re-place one whose court was cleared.
 */
const STATUS_GROUPS: ReadonlyArray<{ label: string; statuses: ReadonlyArray<string | undefined> }> = [
  { label: 'Incomplete', statuses: ['INCOMPLETE'] },
  { label: 'Suspended', statuses: ['SUSPENDED'] },
  { label: 'In progress', statuses: ['IN_PROGRESS'] },
  { label: 'Awaiting result', statuses: ['AWAITING_RESULT'] },
  { label: 'To be played', statuses: ['TO_BE_PLAYED', undefined] },
  { label: 'Complete', statuses: [...COMPLETED_STATUSES] }
];

/** The status group's label; a status no group names keeps its own name, title-cased, after the known groups. */
export function statusGroupLabel(status?: string): string {
  const group = STATUS_GROUPS.find((g) => g.statuses.includes(status));
  if (group) return group.label;
  const words = (status ?? '').toLowerCase().split('_').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function statusGroupRank(label: string): number {
  const index = STATUS_GROUPS.findIndex((g) => g.label === label);
  return index === -1 ? STATUS_GROUPS.length : index;
}

function structureLabel(item: CatalogMatchUpItem): string {
  // Factory-surfaced name takes precedence (rarely user-edited, but
  // when set carries the full canonical structure label).
  if (item.structureName && item.structureName.trim()) return item.structureName.trim();
  const stage = item.stage;
  if (!stage || stage === 'MAIN') return '';
  return STAGE_LABEL[stage] ?? stage.charAt(0) + stage.slice(1).toLowerCase().replace(/_/g, ' ');
}

function minTimeInGroup(items: CatalogMatchUpItem[]): string | undefined {
  let earliest: string | undefined;
  for (const item of items) {
    const t = item.scheduledTime;
    if (!t) continue;
    if (earliest === undefined || t.localeCompare(earliest) < 0) earliest = t;
  }
  return earliest;
}

// Readiness tier for a matchUp: how many of its two sides have a participant
// present (2 = fully ready to play, 1 = awaiting a feeder, 0 = TBD v TBD).
function sideReadiness(item: CatalogMatchUpItem): number {
  const present = (item.sides ?? []).filter((s) => !!s.participantId).length;
  return present > 2 ? 2 : present;
}

/** The consumer's readiness rank; an item without one ranks after any item with one. */
function rankOf(item: CatalogMatchUpItem): number {
  return item.readinessRank ?? Number.POSITIVE_INFINITY;
}

/** Equal infinities compare equal rather than as NaN. */
function ascending(a: number, b: number): number {
  return a === b ? 0 : a - b;
}

// More sides present first, then the consumer's rank.
function compareReadiness(a: CatalogMatchUpItem, b: CatalogMatchUpItem): number {
  return sideReadiness(b) - sideReadiness(a) || ascending(rankOf(a), rankOf(b));
}

/** The operator's order within a time block; an item without one sorts after any item with one. */
function timeOrderOf(item: CatalogMatchUpItem): number {
  return item.timeOrder ?? Number.POSITIVE_INFINITY;
}

// Stable sort within a group: the operator's `timeOrder` first when the mode honours it, then ready
// matches first, TBD last, then the consumer's rank, otherwise preserve the incoming (factory-traversal)
// order.
function sortGroupItems(items: CatalogMatchUpItem[], byTimeOrder: boolean): CatalogMatchUpItem[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        (byTimeOrder ? ascending(timeOrderOf(a.item), timeOrderOf(b.item)) : 0) ||
        compareReadiness(a.item, b.item) ||
        a.index - b.index
    )
    .map((entry) => entry.item);
}

/** A group's readiest matchUp, whatever order its items are displayed in; the first of equals. */
function readiestOf(items: CatalogMatchUpItem[]): CatalogMatchUpItem {
  return items.reduce((best, next) => (compareReadiness(next, best) < 0 ? next : best), items[0]);
}

// Qualifying feeds the main draw, which feeds everything else.
function stageRank(stage?: string): number {
  if (stage === 'QUALIFYING') return 0;
  if (!stage || stage === 'MAIN') return 1;
  return 2;
}

// Where a group sits in its draw: its earliest stage, then its earliest round.
function structuralPosition(items: CatalogMatchUpItem[]): [number, number] {
  let stage = Number.POSITIVE_INFINITY;
  let round = Number.POSITIVE_INFINITY;
  for (const item of items) {
    const s = stageRank(item.stage);
    if (s < stage || (s === stage && item.roundNumber < round)) {
      stage = s;
      round = item.roundNumber;
    }
  }
  return [stage, round];
}

// Where a structure sits in its draw's play order: qualifying before everything else, then the
// consumer's `structureSequence` (absent → main before the rest).
function playOrder(item: CatalogMatchUpItem): [number, number] {
  const qualifying = item.stage === 'QUALIFYING';
  const fallback = qualifying || stageRank(item.stage) === 1 ? 0 : 1;
  return [qualifying ? 0 : 1, item.structureSequence ?? fallback];
}

// A group's earliest play-order position across its items.
function earliestPlayOrder(items: CatalogMatchUpItem[]): [number, number] {
  return items
    .map(playOrder)
    .reduce((best, next) => (next[0] < best[0] || (next[0] === best[0] && next[1] < best[1]) ? next : best));
}

type Group = [string, CatalogMatchUpItem[]];
type GroupComparator = (a: Group, b: Group) => number;

/**
 * The order a mode's groups have by construction, or none.
 *
 *   - time:      the clock; "No time" last.
 *   - round:     stage, then round number. Round labels do not sort ("F" < "QF" < "R16"), so the
 *                label is never the structure.
 *   - structure: where each structure is played in its draw — qualifying first, then each draw's
 *                first structure, then each draw's second, and so on (`structureSequence`) — across
 *                every event, because that is the order they go onto the grid.
 *   - status:    the director's order — incomplete, suspended, in progress, awaiting result, to be played, complete.
 *   - event, draw: no structural order between groups.
 */
function structuralComparator(mode: MatchUpCatalogGroupBy): GroupComparator {
  if (mode === 'time') {
    // Group keys are unique, so two groups never share a key — No time included.
    return ([ak], [bk]) => {
      if (ak === TIME_NONE) return 1;
      if (bk === TIME_NONE) return -1;
      return ak.localeCompare(bk, undefined, { numeric: true });
    };
  }
  if (mode === 'round') {
    return ([, a], [, b]) => {
      const [as, ar] = structuralPosition(a);
      const [bs, br] = structuralPosition(b);
      return ascending(as, bs) || ascending(ar, br);
    };
  }
  if (mode === 'status') {
    return ([ak], [bk]) => ascending(statusGroupRank(ak), statusGroupRank(bk));
  }
  if (mode === 'structure') {
    return ([, a], [, b]) => {
      const [aq, as] = earliestPlayOrder(a);
      const [bq, bs] = earliestPlayOrder(b);
      return ascending(aq, bq) || ascending(as, bs);
    };
  }
  return () => 0;
}

export function groupMatchUpCatalog(
  items: CatalogMatchUpItem[],
  mode: MatchUpCatalogGroupBy
): Map<string, CatalogMatchUpItem[]> {
  const m = new Map<string, CatalogMatchUpItem[]>();

  const keyFn = (it: CatalogMatchUpItem): string => {
    if (mode === 'draw') return `${it.eventName} — ${it.drawName ?? it.drawId}`;
    if (mode === 'round') return it.roundName ?? `Round ${it.roundNumber}`;
    if (mode === 'structure') {
      const suffix = structureLabel(it);
      return suffix ? `${it.eventName} — ${suffix}` : it.eventName;
    }
    if (mode === 'time') return it.scheduledTime ?? TIME_NONE;
    if (mode === 'status') return statusGroupLabel(it.matchUpStatus);
    return it.eventName;
  };

  for (const it of items) {
    const k = keyFn(it);
    const arr = m.get(k);
    if (arr) arr.push(it);
    else m.set(k, [it]);
  }

  // Smart sort, in priority order:
  //   1. Structure — the order the mode's groups have by construction (see
  //      `structuralComparator`). Readiness never outranks it: Round 1 stays
  //      above Round 2 even when Round 2 is the readier.
  //   2. Readiness — side readiness (a group with a fully-ready match above one
  //      with only partial/TBD matches), then the consumer's `readinessRank`,
  //      measured on the group's readiest matchUp.
  //   3. Earliest scheduledTime — the group whose next matchUp starts soonest
  //      sits higher; unscheduled groups sink.
  //   4. Natural-numeric alpha on the key so "Round 2" precedes "Round 10".
  // Items within each group are readiness-sorted too (ready above TBD), stable
  // otherwise. Grouped by time, the operator's `timeOrder` comes first: ordered
  // matchUps lead, ascending, and the rest follow in readiness order. It orders
  // items only, never groups — a time group's place is its clock — and no other
  // mode reads it, because orders from different time blocks do not compare.
  const byTimeOrder = mode === 'time';
  const groups = [...m.entries()].map(([key, arr]) => ({
    key,
    items: sortGroupItems(arr, byTimeOrder),
    readiest: readiestOf(arr)
  }));
  const structural = structuralComparator(mode);
  return new Map(
    groups
      .sort((a, b) => {
        const s = structural([a.key, a.items], [b.key, b.items]);
        if (s !== 0) return s;
        // A group is as ready as its readiest matchUp — measured explicitly, so the order the items are
        // displayed in (which `timeOrder` can lead) never moves the group.
        const r = compareReadiness(a.readiest, b.readiest);
        if (r !== 0) return r;
        const at = minTimeInGroup(a.items);
        const bt = minTimeInGroup(b.items);
        if (at !== undefined && bt !== undefined && at !== bt) return at.localeCompare(bt);
        if (at !== undefined && bt === undefined) return -1;
        if (at === undefined && bt !== undefined) return 1;
        return a.key.localeCompare(b.key, undefined, { numeric: true });
      })
      .map(({ key, items }): Group => [key, items])
  );
}

/** The state a catalog view is derived from — every field `visibleCatalogGroups` reads. */
type CatalogViewState = Pick<
  SchedulePageState,
  | 'matchUpCatalog'
  | 'catalogSearchQuery'
  | 'catalogFilters'
  | 'showCompleted'
  | 'showScheduled'
  | 'scheduledBehavior'
  | 'catalogGroupBy'
>;

/**
 * The groups the catalog shows for a state, in display order. One derivation for the panel that draws
 * them and the store that collapses them, so "collapse all" collapses exactly what is on screen.
 */
export function visibleCatalogGroups(state: CatalogViewState): Map<string, CatalogMatchUpItem[]> {
  const behavior = state.showScheduled ? state.scheduledBehavior : 'hide';
  const filtered = filterMatchUpCatalog(
    state.matchUpCatalog,
    state.catalogSearchQuery,
    behavior,
    state.catalogFilters,
    state.showCompleted
  );
  return groupMatchUpCatalog(filtered, state.catalogGroupBy);
}

/** True when the catalog shows at least one group and every group it shows is collapsed. */
export function allCatalogGroupsCollapsed(
  state: CatalogViewState & Pick<SchedulePageState, 'catalogCollapsedGroups'>
): boolean {
  const keys = [...visibleCatalogGroups(state).keys()];
  const collapsed = new Set(state.catalogCollapsedGroups ?? []);
  return keys.length > 0 && keys.every((key) => collapsed.has(key));
}

/**
 * Every state field the catalog's CARDS are built from, in a fixed order. The store emits on every
 * write — a selection, the Inspector toggle, a date-strip push — and rebuilding every card for each one
 * re-ran the consumer's `renderCardExtra` per card (engine work per card in TMX) to move one highlight.
 * `selectedMatchUp` is deliberately absent: the panel moves the highlight on the cards it already has.
 * Compared by reference (`sameCatalogCardInputs`): the consumer pushes a new catalog array when its data
 * changes.
 */
export function catalogCardInputs(
  state: CatalogViewState & Pick<SchedulePageState, 'catalogCollapsedGroups'>
): unknown[] {
  return [
    state.matchUpCatalog,
    state.catalogSearchQuery,
    state.catalogGroupBy,
    state.catalogFilters,
    state.showCompleted,
    state.showScheduled,
    state.scheduledBehavior,
    state.catalogCollapsedGroups
  ];
}

/** True when the cards built from `previous` are still the cards `next` asks for. */
export function sameCatalogCardInputs(previous: unknown[] | null, next: unknown[]): boolean {
  return !!previous && previous.length === next.length && previous.every((value, i) => value === next[i]);
}

export interface CatalogRenderGroup {
  groupKey: string;
  /** Every matchUp the group holds; its header counts these. */
  items: CatalogMatchUpItem[];
  collapsed: boolean;
  /** The matchUps to build cards for, in order: none for a collapsed group. */
  cards: CatalogMatchUpItem[];
  /** The gender all of `items` share, if they do; colours the header label. */
  gender?: string;
}

/**
 * The gender every item of a group shares, or undefined when they differ or any item has none.
 * A group header is coloured only when the colour is true of the whole group: an event group
 * always is, a round or time group only when it happens to hold one gender.
 */
export function sharedGender(items: readonly CatalogMatchUpItem[]): string | undefined {
  const gender = items[0]?.gender;
  return gender && items.every((item) => item.gender === gender) ? gender : undefined;
}

/** The groups the catalog draws for a state, in display order, with what each one builds. */
export function catalogRenderGroups(
  state: CatalogViewState & Pick<SchedulePageState, 'catalogCollapsedGroups'>
): CatalogRenderGroup[] {
  const collapsedGroups = new Set(state.catalogCollapsedGroups ?? []);
  return [...visibleCatalogGroups(state)].map(([groupKey, items]) => {
    const collapsed = collapsedGroups.has(groupKey);
    return { groupKey, items, collapsed, cards: collapsed ? [] : items, gender: sharedGender(items) };
  });
}
