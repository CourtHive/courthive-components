/**
 * Active Strip — one-row court summary that sits above the court grid.
 *
 * For each court column the strip shows what's "active": in-progress matchUp,
 * else next pending, else free (completed-only columns render empty).
 * Each cell is a drop target — when a matchUp is dropped, the strip uses the
 * scheduled floor inference (computeActiveStripDropTarget) to pick a sensible
 * row in the underlying grid and fires onMatchUpDrop with the resolved target.
 *
 * Layout: when the consumer supplies `gridTemplateColumns` matching the grid
 * below, the strip switches to CSS grid and emits a leading spacer cell so its
 * court cells align horizontally with the grid's court columns.
 *
 * Cell content: by default the strip renders nothing for free cells and a
 * minimal participant text for active/next cells. Pass `renderCell` to render
 * a richer DOM (e.g. the same buildScheduleGridCell DOM used in the grid).
 */

import { computeActiveStrip, computeActiveStripDropTarget } from '../domain/activeStrip';
import { DRAG_PAYLOAD_MIME, parseDragPayload } from '../domain/dragPayload';
import { renderStatusPill } from '../../renderStructure/renderStatusPill';
import { clampProgress, createProgressBar } from './progressBar';

// constants and types
import type { SchedulePageDragPayload, SchedulePageState, UIPanel } from '../types';
import { matchUpStatusConstants } from 'competition-factory';
import type { ProgressValue } from './progressBar';
import type {
  ActiveStripCell,
  ActiveStripDropCandidate,
  ActiveStripDropTarget,
  ActiveStripGrid,
  ActiveStripGridMatchUp,
  ActiveStripStatusOptions
} from '../domain/activeStrip';

const { INCOMPLETE } = matchUpStatusConstants;
/** The cell state of a live matchUp: the only one that draws a progress bar. */
const LIVE_STATE = 'in-progress';

export interface ActiveStripCourtMeta {
  courtId: string;
  label: string;
}

/**
 * Active availability block surfaced on a court for the current clock time.
 * When present, the strip renders a labeled banner inside the court's cell
 * (e.g. "PRACTICE 14:00–16:00") so the TD sees at a glance that the court
 * has a non-matchUp time reservation in effect.
 *
 * The strip itself is data-driven and does NOT poll the clock; consumers
 * are expected to refresh `ActiveStripPanelData` periodically (e.g. every
 * 30s) with the blocks active at "now".
 */
export interface ActiveStripCourtBlock {
  /** Block type label, used as the banner intent class (e.g. "PRACTICE", "MAINTENANCE"). */
  type: string;
  /**
   * Banner headline — normally the block type ("PRACTICE"). Wraps rather than truncates.
   * Put the time window in `timeRange` so it gets its own line; a label that carries both
   * ("PRACTICE 14:00–16:00") still renders, but has to share one line and breaks at the space.
   */
  label: string;
  /**
   * The block's time window, pre-formatted by the consumer — e.g. "14:00–16:00". Rendered on its
   * own non-wrapping line beneath the label, so the end time is always readable in a narrow column.
   */
  timeRange?: string;
  /**
   * Optional short note (block.reason, registrant name from a future practice-registration system,
   * etc.). Dropped when it only repeats `label` (case-insensitive): a reason of "BLOCKED" under a
   * "BLOCKED" headline says nothing twice.
   */
  detail?: string;
}

/**
 * A block that has not started yet on a court that is free right now.
 *
 * Distinct from `ActiveStripCourtBlock`, which is a block in force. This one is
 * about the runway left before it: the question a director asks of an idle court
 * is "can I still put something on it", and the answer is a duration, not a
 * banner.
 */
export interface ActiveStripUpcomingBlock {
  /** Block type, for the colour — same vocabulary as `ActiveStripCourtBlock.type`. */
  type: string;
  /** Pre-formatted by the consumer, e.g. "40m → MAINTENANCE". */
  label: string;
  /** Hover text — the consumer owns the wording. */
  title?: string;
}

export interface ActiveStripPanelData {
  /** Court columns, in display order. The strip computes one cell per column. */
  grid: ActiveStripGrid;
  /**
   * MatchUps that should have started by now and have not been called — see
   * `ActiveStripStatusOptions.dueMatchUpIds`. Supplied per refresh because it
   * moves with the clock.
   */
  dueMatchUpIds?: readonly string[];
  /**
   * matchUpId → how far that live matchUp has gone towards its end, drawn as a bar along the bottom of its cell.
   * Only a cell in the `in-progress` state shows it. Supplied per refresh because it moves with every score.
   */
  matchUpProgress?: Record<string, ProgressValue>;
  /**
   * courtId → the block bearing down on a court that is currently FREE. The
   * consumer decides when one is worth showing; the strip only paints it.
   *
   * Ignored for a court that has a block in force (`courtBlocks` wins — a banner
   * about now beats a countdown to later) and for one with a matchUp on it,
   * where `courtBlockEdges` carries the same fact in the form that suits an
   * occupied court.
   */
  courtUpcomingBlocks?: Record<string, ActiveStripUpcomingBlock>;
  /**
   * courtId → a block that will come into force while the matchUp currently on
   * that court is still expected to be playing. Painted as a top-edge stripe:
   * a separate axis from the left-border state language, so a LIVE match on a
   * court about to close shows both rather than one hiding the other.
   */
  courtBlockEdges?: Record<string, ActiveStripUpcomingBlock>;
  /** Optional display labels per courtId. Falls back to courtId. */
  courts?: ActiveStripCourtMeta[];
  /**
   * Optional map of courtId → active availability block. When provided, the
   * strip renders a colored banner inside the court's active cell.
   */
  courtBlocks?: Record<string, ActiveStripCourtBlock>;
  /**
   * CSS grid-template-columns applied to the strip root. When provided, the
   * strip lays out as `display: grid` with a leading spacer occupying the
   * first column, so its court cells align with the grid below.
   */
  gridTemplateColumns?: string;
  /**
   * Explicit min-width applied to the strip root, e.g. to match the grid
   * below so both scroll horizontally as one when wrapped in a shared
   * scroll container.
   */
  minWidth?: string;
}

export interface ActiveStripPanelCallbacks {
  /**
   * Called when a matchUp is dropped onto a court's strip cell.
   * The target carries the courtId and the inferred rowIndex.
   * Consumer is responsible for committing the schedule mutation.
   */
  onMatchUpDrop?: (payload: SchedulePageDragPayload, target: ActiveStripDropTarget, event: DragEvent) => void;
}

export type ActiveStripCellRenderer = (matchUp: ActiveStripGridMatchUp) => HTMLElement | null;

export interface ActiveStripPanelOptions {
  statusOptions?: ActiveStripStatusOptions;
  /** Min-height applied to each strip cell. Match the grid row height for visual parity. */
  cellHeight?: string;
  /** Optional renderer for cells with a matchUp. Receives the cell's matchUp (incl. opaque payload). */
  renderCell?: ActiveStripCellRenderer;
  /** Small label rendered inside the leading spacer (e.g. "Now"). Hidden when omitted. */
  spacerLabel?: string;
}

export interface ActiveStripPanel extends UIPanel<SchedulePageState> {
  setData: (data: ActiveStripPanelData) => void;
}

const DROP_OVER_CLASS = 'drop-over';

// A wall clock: the court is idle, and its queued matchUps are waiting for their time (or a call).
const PENDING_ICON =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>';

function attachDropTarget(
  root: HTMLElement,
  cell: ActiveStripCell,
  callbacks: ActiveStripPanelCallbacks,
  getGrid: () => ActiveStripGrid,
  statusOptions?: ActiveStripStatusOptions
): void {
  root.addEventListener('dragover', (e) => {
    e.preventDefault();
    root.classList.add(DROP_OVER_CLASS);
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  });
  root.addEventListener('dragleave', () => {
    root.classList.remove(DROP_OVER_CLASS);
  });
  root.addEventListener('drop', (e) => {
    root.classList.remove(DROP_OVER_CLASS);
    e.preventDefault();
    if (!callbacks.onMatchUpDrop) return;

    const payload = parseDragPayload(e.dataTransfer?.getData(DRAG_PAYLOAD_MIME));
    if (!payload) return;

    const candidate: ActiveStripDropCandidate = {
      matchUpId: payload.matchUp.matchUpId,
      drawId: payload.matchUp.drawId,
      roundNumber: payload.matchUp.roundNumber,
      participantIds: (payload.matchUp.sides ?? []).map((s) => s.participantId).filter((id): id is string => !!id)
    };

    const target = computeActiveStripDropTarget(getGrid(), cell.courtId, candidate, statusOptions);
    callbacks.onMatchUpDrop(payload, target, e);
  });
}

/**
 * The banner for a block in force: type, then time window, then detail — one line each, so the
 * stack reads top-down in a column too narrow to hold the type and the window side by side.
 */
function buildBlockBanner(courtBlock: ActiveStripCourtBlock): HTMLElement {
  const banner = document.createElement('div');
  banner.className = `spl-active-strip-block-banner block-${courtBlock.type.toLowerCase()}`;
  const line = (className: string, text: string) => {
    const span = document.createElement('span');
    span.className = className;
    span.textContent = text;
    banner.appendChild(span);
  };
  line('spl-active-strip-block-label', courtBlock.label);
  if (courtBlock.timeRange) line('spl-active-strip-block-time', courtBlock.timeRange);
  const detailText = blockDetailToShow(courtBlock);
  if (detailText) line('spl-active-strip-block-detail', detailText);
  return banner;
}

/** The band's tint, spanning the spacer and `courts` court columns. Absolutely placed, so it takes no grid cell. */
function buildGround(courts: number): HTMLElement {
  const ground = document.createElement('div');
  ground.className = 'spl-active-strip-ground';
  ground.setAttribute('aria-hidden', 'true');
  ground.style.gridColumn = `1 / ${courts + 2}`;
  return ground;
}
/**
 * The detail line, or nothing. A detail that only restates the headline (or the raw block type) adds
 * a line and no information — a court block whose `reason` was left as "BLOCKED" is the common case.
 */
function blockDetailToShow(block: ActiveStripCourtBlock): string | undefined {
  const detail = block.detail?.trim();
  if (!detail) return undefined;
  const key = detail.toLocaleUpperCase();
  const repeatsHeadline =
    key === block.label.trim().toLocaleUpperCase() || key === block.type.trim().toLocaleUpperCase();
  return repeatsHeadline ? undefined : detail;
}

function statePillLabel(state: ActiveStripCell['state']): string | null {
  if (state === LIVE_STATE) return 'LIVE';
  if (state === 'suspended') return 'SUSP';
  if (state === 'next') return 'NEXT';
  if (state === 'due') return 'DUE';
  return null;
}

/** The progress a live cell shows; the shown map remembers it so the next rebuild eases from it. */
type CellProgress = { value?: ProgressValue; shown: Map<string, number> };

function appendProgress(root: HTMLElement, cell: ActiveStripCell, progress?: CellProgress): void {
  const matchUpId = cell.matchUp?.matchUpId;
  if (!progress?.value || !matchUpId || cell.state !== LIVE_STATE) return;
  root.appendChild(createProgressBar(progress.value, progress.shown.get(matchUpId)));
}

function buildCellElement(
  cell: ActiveStripCell,
  callbacks: ActiveStripPanelCallbacks,
  getGrid: () => ActiveStripGrid,
  options: ActiveStripPanelOptions,
  courtBlock?: ActiveStripCourtBlock,
  edges?: { upcoming?: ActiveStripUpcomingBlock; edge?: ActiveStripUpcomingBlock },
  progress?: CellProgress
): HTMLElement {
  const root = document.createElement('div');
  // The score can occupy the court without implying that play is live.
  const incomplete = cell.matchUp?.matchUpStatus === INCOMPLETE;
  root.className = `spl-active-strip-cell state-${incomplete ? 'incomplete' : cell.state}`;
  if (courtBlock) {
    root.classList.add('has-availability-block');
    // When the court has an active block AND an active matchUp at the same
    // clock time, the cell flashes — surfacing the conflict at a glance.
    // Free cells (no matchUp) don't conflict; just the block banner shows.
    if (cell.state !== 'free' && cell.matchUp) {
      root.classList.add('has-block-conflict');
    }
  }
  root.dataset.courtId = cell.courtId;
  if (cell.rowIndex !== undefined) root.dataset.rowIndex = String(cell.rowIndex);
  if (options.cellHeight) root.style.minHeight = options.cellHeight;

  if (courtBlock) root.appendChild(buildBlockBanner(courtBlock));

  if (cell.state !== 'free' && cell.matchUp) {
    const content = options.renderCell?.(cell.matchUp);
    if (content) {
      root.appendChild(content);
    } else {
      const body = document.createElement('div');
      body.className = 'spl-active-strip-body';
      body.textContent = cell.matchUp.participantIds.join(' – ') || cell.matchUp.matchUpId;
      root.appendChild(body);
    }
  }

  // Runway on an idle court: how long before it is taken away. Suppressed while
  // a block is already in force — a banner about now beats a countdown to later.
  const occupied = cell.state !== 'free' && !!cell.matchUp;

  // An idle court with matchUps still queued in its column: a quiet marker, not a state — the court
  // IS free right now, but the slot will fill on its own when the next one is called.
  if (!occupied && !courtBlock && cell.hasPending) {
    const pending = document.createElement('span');
    pending.className = 'spl-active-strip-pending';
    pending.title = 'Pending matches on this court';
    pending.innerHTML = PENDING_ICON;
    root.appendChild(pending);
  }
  if (!occupied && !courtBlock && edges?.upcoming) {
    const runway = document.createElement('div');
    runway.className = `spl-active-strip-runway block-${edges.upcoming.type.toLowerCase()}`;
    runway.textContent = edges.upcoming.label;
    if (edges.upcoming.title) runway.title = edges.upcoming.title;
    root.appendChild(runway);
  }

  // A block arriving mid-match: a top-edge stripe, deliberately a different axis
  // from the left border that carries LIVE / SUSP / NEXT / DUE, so the two
  // compose instead of one hiding the other.
  if (occupied && edges?.edge) {
    root.classList.add('has-block-edge', `edge-${edges.edge.type.toLowerCase()}`);
    if (edges.edge.title) root.title = edges.edge.title;
  }

  const pillText = statePillLabel(cell.state);
  if (incomplete) {
    const pill = renderStatusPill({ matchUpStatus: INCOMPLETE });
    pill.classList.add('spl-active-strip-state-pill');
    root.appendChild(pill);
  } else if (pillText) {
    const pill = document.createElement('span');
    pill.className = 'spl-active-strip-state-pill';
    pill.textContent = pillText;
    // 'SUSP' is abbreviated for the compact pill zone — spell it out on hover.
    if (cell.state === 'suspended') pill.title = 'Suspended';
    if (cell.state === 'due') pill.title = 'Should have started — not called to court';
    root.appendChild(pill);
  }

  appendProgress(root, cell, progress);

  attachDropTarget(root, cell, callbacks, getGrid, options.statusOptions);
  return root;
}

function buildSpacer(options: ActiveStripPanelOptions, onStrip: number): HTMLElement {
  const spacer = document.createElement('div');
  spacer.className = 'spl-active-strip-spacer';
  if (options.cellHeight) spacer.style.minHeight = options.cellHeight;
  if (options.spacerLabel) {
    const label = document.createElement('span');
    label.className = 'spl-active-strip-spacer-label';
    label.textContent = options.spacerLabel;
    spacer.appendChild(label);
    // How many strip cells hold a matchUp, live or not: in progress, suspended, due and next all count
    // (CA, 2026-10-27). A free court counts nothing.
    const count = document.createElement('span');
    count.className = 'spl-active-strip-spacer-count';
    count.textContent = `(${onStrip})`;
    count.title = onStrip === 1 ? '1 court with a matchUp' : `${onStrip} courts with a matchUp`;
    spacer.appendChild(count);
  }
  return spacer;
}

export function buildActiveStripPanel(
  callbacks: ActiveStripPanelCallbacks = {},
  options: ActiveStripPanelOptions = {}
): ActiveStripPanel {
  const root = document.createElement('div');
  root.className = 'spl-active-strip';

  let data: ActiveStripPanelData = { grid: { columns: [] }, courts: [] };
  // matchUpId → the fraction each live cell showed at the last render, so a rebuilt bar eases from it.
  let shownProgress = new Map<string, number>();

  function getGrid(): ActiveStripGrid {
    return data.grid;
  }

  function render(): void {
    root.innerHTML = '';
    const onGrid = !!data.gridTemplateColumns;
    root.classList.toggle('spl-active-strip--grid', onGrid);
    if (onGrid) {
      root.style.display = 'grid';
      root.style.gridTemplateColumns = data.gridTemplateColumns ?? '';
    } else {
      root.style.display = '';
      root.style.gridTemplateColumns = '';
    }
    root.style.minWidth = data.minWidth ?? '';

    // `dueMatchUpIds` rides on the DATA rather than the panel options: which
    // matchUps are overdue changes with the clock and with every mutation, while
    // `options` is fixed when the panel is built.
    const statusOptions = data.dueMatchUpIds
      ? { ...options.statusOptions, dueMatchUpIds: new Set(data.dueMatchUpIds) }
      : options.statusOptions;
    const cells = computeActiveStrip(data.grid, statusOptions);

    // On the grid's columns the band's tint is its own layer, under the spacer and the courts only: a column the
    // grid below holds without a court has nothing over it.
    if (onGrid) root.appendChild(buildGround(cells.length));
    // Leading spacer aligns court cells with the grid below the row-number column.
    const onStrip = cells.filter((cell) => cell.matchUp).length;
    root.appendChild(buildSpacer(options, onStrip));
    const nextShown = new Map<string, number>();
    for (const cell of cells) {
      const block = data.courtBlocks?.[cell.courtId];
      const edges = {
        upcoming: data.courtUpcomingBlocks?.[cell.courtId],
        edge: data.courtBlockEdges?.[cell.courtId]
      };
      const matchUpId = cell.matchUp?.matchUpId;
      const value = matchUpId ? data.matchUpProgress?.[matchUpId] : undefined;
      if (matchUpId && value && cell.state === LIVE_STATE) nextShown.set(matchUpId, clampProgress(value.fraction));
      const progress = { value, shown: shownProgress };
      root.appendChild(buildCellElement(cell, callbacks, getGrid, options, block, edges, progress));
    }
    shownProgress = nextShown;
  }

  function setData(next: ActiveStripPanelData): void {
    data = next;
    render();
  }

  function update(state: SchedulePageState): void {
    root.hidden = !state.activeStripVisible;
  }

  return { element: root, setData, update };
}
