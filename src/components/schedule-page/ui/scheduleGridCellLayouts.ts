/**
 * Schedule Grid Cell — the fixed layouts: Cards, Tiles and Draw.
 *
 * The classic cell (`scheduleGridCell.ts`) is built for a grid of twenty or more courts: small centred
 * text in configurable header/body/footer zones. On six or eight courts that leaves most of each cell
 * empty. These three layouts spend the room instead: larger type, two participant rows with set scores
 * in aligned columns, and a state the operator can read from across the room.
 *
 *   - `cards`  a card per matchUp; time and status on top, event underneath.
 *   - `tiles`  the tile's fill says the state; names keep the grid's gender colours.
 *   - `draw`   a side panel for time and round beside ruled participant rows, as in a draw.
 *
 * All three are filled, not configured: `header` / `body` / `footer` are the classic cell's. They share
 * one set of parts and differ only in where each part goes, so a state reads the same in every layout.
 * `scheduleGridCell.ts` still owns the cell element, its data attributes, status classes and conflict
 * hover; this file only fills it.
 */

import { renderStatusPill } from '../../renderStructure/renderStatusPill';
import { timeModifierLabels } from '../domain/timeModifierLabels';
import { memberNamesLabel } from '../domain/utils';

// constants and types
import { matchUpStatusConstants } from 'competition-factory';
import type {
  ScheduleCellConfig,
  ScheduleCellData,
  ScheduleCellLayout,
  ScheduleCellLayoutLabels,
  ScheduleCellSet,
  ScheduleCellSide
} from '../types';

import './schedule-grid-cell-layouts.css';

const { INCOMPLETE, BYE } = matchUpStatusConstants;

/** Above this many courts the fixed layouts run out of width and the classic cell is the better default. */
export const LAYOUT_COURT_LIMIT = 10;

/** The layout a grid of `courtCount` courts starts in, until the operator chooses one. */
export function defaultScheduleCellLayout(courtCount: number): ScheduleCellLayout {
  return courtCount > 0 && courtCount <= LAYOUT_COURT_LIMIT ? 'tiles' : 'classic';
}

/** What a layout says about where a matchUp is in its day. Drives the fill, not only the label. */
export type ScheduleCellState = 'done' | 'live' | 'incomplete' | 'called' | 'waiting' | 'bye' | 'off' | 'scheduled';

export const DEFAULT_LAYOUT_LABELS: ScheduleCellLayoutLabels = {
  final: 'Final',
  retired: 'Ret.',
  defaulted: 'Def.',
  walkover: 'W/O',
  doubleWalkover: 'D. W/O',
  abandoned: 'Abandoned',
  cancelled: 'Cancelled',
  live: 'Live',
  called: 'Called',
  waiting: 'Waiting',
  tbd: 'TBD',
  bye: 'BYE',
  byeReserved: 'BYE — Court reserved',
  winner: 'winner'
};

const DONE: Record<string, keyof ScheduleCellLayoutLabels> = {
  COMPLETED: 'final',
  RETIRED: 'retired',
  DEFAULTED: 'defaulted',
  DOUBLE_DEFAULT: 'defaulted',
  WALKOVER: 'walkover',
  DOUBLE_WALKOVER: 'doubleWalkover'
};
const OFF: Record<string, keyof ScheduleCellLayoutLabels> = { ABANDONED: 'abandoned', CANCELLED: 'cancelled' };

/** The state, and the key of the word that names it (none while a matchUp is simply scheduled). */
export function scheduleCellState(data: ScheduleCellData): {
  state: ScheduleCellState;
  label?: keyof ScheduleCellLayoutLabels;
} {
  const status = data.matchUpStatus?.toUpperCase() ?? '';
  if (status === BYE || data.sides?.some((side) => side?.bye)) {
    return { state: 'bye', label: data.schedule?.courtId ? 'byeReserved' : 'bye' };
  }
  if (DONE[status]) return { state: 'done', label: DONE[status] };
  if (OFF[status]) return { state: 'off', label: OFF[status] };
  if (status === 'IN_PROGRESS') return { state: 'live', label: 'live' };
  if (status === INCOMPLETE) return { state: 'incomplete' };
  if (data.schedule?.calledAt) return { state: 'called', label: 'called' };
  if (data.timeLate) return { state: 'waiting', label: 'waiting' };
  return { state: 'scheduled' };
}

/** One side's scores, set by set. `lost` carries the tiebreak points the side lost the set with. */
export type SideSetScore = { text: string; tiebreak?: string; won: boolean };

/**
 * A side's set scores from the structured sets. A set tiebreak shows the loser's tiebreak points
 * beside the loser's games (`7  6⁴`), the way a draw does; a match tiebreak has no games, so its
 * points are the score.
 */
export function sideSetScores(sets: readonly ScheduleCellSet[] | undefined, sideNumber: 1 | 2): SideSetScore[] {
  const other = sideNumber === 1 ? 2 : 1;
  const scores: SideSetScore[] = [];
  for (const set of sets ?? []) {
    const games = set[`side${sideNumber}Score`];
    const otherGames = set[`side${other}Score`];
    const points = set[`side${sideNumber}TiebreakScore`];
    const otherPoints = set[`side${other}TiebreakScore`];
    const won = set.winningSide === sideNumber;
    const hasGames = typeof games === 'number' && typeof otherGames === 'number' && games + otherGames > 0;
    if (hasGames) {
      const lostTiebreak = typeof points === 'number' && typeof otherPoints === 'number' && points < otherPoints;
      scores.push({ text: String(games), tiebreak: lostTiebreak ? String(points) : undefined, won });
    } else if (typeof points === 'number' && typeof otherPoints === 'number') {
      scores.push({ text: String(points), won });
    }
  }
  return scores;
}

type Helpers = { formatName: (name: string | undefined, format?: string) => string };
type Parts = {
  data: ScheduleCellData;
  cfg: ScheduleCellConfig;
  labels: ScheduleCellLayoutLabels;
  state: ScheduleCellState;
  statusText: string;
  helpers: Helpers;
};

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function row(className: string, ...children: (HTMLElement | null)[]): HTMLElement {
  const node = el('div', className);
  for (const child of children) if (child) node.append(child);
  return node;
}

// ── Parts ──

/** The clock, boxed with its elapsed label when the host says the time has passed. Null without a time. */
function timePart({ data, cfg }: Parts, lateLabel = true): HTMLElement | null {
  const time = timeModifierLabels(data.schedule, cfg.timeModifierLabels);
  if (!time?.time) return null;
  const node = el('span', 'spl-gc-time');
  const clock = document.createElement('bdi');
  clock.dir = 'ltr';
  clock.textContent = time.time;
  node.append(clock);
  const reasons = [time.title];
  if (data.timeLate) {
    node.dataset.late = 'true';
    if (lateLabel) node.append(el('span', 'spl-gc-late', data.timeLate.label));
    if (data.timeLate.title) reasons.unshift(data.timeLate.title);
  }
  node.title = reasons.filter(Boolean).join('\n');
  return node;
}

/** Time modifiers and the court annotation: what qualifies the time, or stands in for one. */
function modifierPart({ data, cfg }: Parts): HTMLElement | null {
  const time = timeModifierLabels(data.schedule, cfg.timeModifierLabels);
  if (!time) return null;
  const words = [...time.compact, time.courtAnnotation].filter(Boolean);
  if (!words.length) return null;
  const node = el('span', 'spl-gc-mod', words.join(' · '));
  node.title = time.title;
  return node;
}

function statusPart({ state, statusText }: Parts): HTMLElement | null {
  if (state === 'incomplete') return renderStatusPill({ matchUpStatus: INCOMPLETE });
  return statusText ? el('span', 'spl-gc-status', statusText) : null;
}

/**
 * The round as a cell shows it: the policy's short name (QF, not Quarterfinal), which fits the
 * layouts' narrow round slot, else the full name. The full name is the tooltip.
 */
function roundLabel(data: ScheduleCellData): string | undefined {
  return data.abbreviatedRoundName || data.roundName;
}

function eventPart({ data }: Parts, withRound = true): HTMLElement | null {
  const text = [data.eventName, withRound ? roundLabel(data) : undefined].filter(Boolean).join(' · ');
  if (!text) return null;
  const node = el('span', 'spl-gc-event', text);
  node.title = [data.eventName, withRound ? data.roundName : undefined].filter(Boolean).join(' · ') || text;
  return node;
}

/** The score as one line, for a result that arrived without structured sets. */
function scoreLinePart({ data }: Parts): HTMLElement | null {
  if (data.score?.sets?.length || !data.score?.scoreStringSide1) return null;
  return el('span', 'spl-gc-scoreline', data.score.scoreStringSide1);
}

function setsPart(parts: Parts, sideNumber: 1 | 2): HTMLElement | null {
  const scores = sideSetScores(parts.data.score?.sets, sideNumber);
  if (!scores.length) return null;
  const node = el('span', 'spl-gc-sets');
  for (const score of scores) {
    const set = el('span', 'spl-gc-set', score.text);
    if (score.won) set.dataset.won = 'true';
    if (score.tiebreak) set.append(el('sup', 'spl-gc-tiebreak', score.tiebreak));
    node.append(set);
  }
  return node;
}

function sideRow(parts: Parts, side: ScheduleCellSide | undefined, sideNumber: 1 | 2, fallback?: string): HTMLElement {
  const { data, cfg, labels, helpers } = parts;
  const node = el('div', 'spl-gc-side');
  node.dataset.side = String(sideNumber);
  const known = !!side?.participantName && !side.bye;
  const text = side?.bye
    ? labels.bye
    : helpers.formatName(side?.participantName, cfg.participantDisplay?.nameFormat) || fallback || labels.tbd;
  const name = el('span', 'spl-gc-name', text);
  name.title = (side && memberNamesLabel(side)) || text;
  if (!known) node.dataset.tbd = 'true';
  node.append(name);
  // Always shown: `participantDisplay.showSeed` is one of the classic cell's configurable fields.
  if (known && side?.seedNumber) node.append(el('span', 'spl-gc-seed', String(side.seedNumber)));
  if (data.winningSide === sideNumber) {
    node.dataset.winner = 'true';
    const mark = el('span', 'spl-gc-win', '✓');
    mark.setAttribute('role', 'img');
    mark.setAttribute('aria-label', labels.winner);
    node.append(mark);
  } else if (data.winningSide) node.dataset.winner = 'false';
  const sets = setsPart(parts, sideNumber);
  if (sets) node.append(sets);
  return node;
}

/** Always two rows, so every cell of a row keeps the same shape whatever is known about its sides. */
function sidesPart(parts: Parts): HTMLElement {
  const { data, labels } = parts;
  const bySide = (n: number) => (data.sides ?? []).find((side, i) => (side.sideNumber ?? i + 1) === n);
  const potential = (index: number) => {
    if (parts.cfg.participantDisplay?.showPotentials === false) return undefined;
    const names = (data.potentialParticipants?.[index] ?? []).map((p: any) => p?.participantName).filter(Boolean);
    return names.length ? names.join(' / ') : undefined;
  };
  // With no side placed yet the potentials are listed in side order; with one, the lone list is the open side's.
  const placed = [bySide(1), bySide(2)];
  const openOnly = placed.filter((side) => !side?.participantName && !side?.bye).length === 1;
  const fallback = (index: number) => (openOnly ? potential(0) : potential(index));
  const isBye = data.matchUpStatus?.toUpperCase() === 'BYE';
  const second = !placed[1] && isBye ? { bye: true } : placed[1];
  const node = el('div', 'spl-gc-sides');
  node.append(
    sideRow(parts, placed[0], 1, fallback(0) ?? labels.tbd),
    sideRow(parts, second, 2, fallback(1) ?? labels.tbd)
  );
  return node;
}

// ── Layouts ──

const FOOT = 'spl-gc-foot';
const TOP = 'spl-gc-top';

// Compact drops the bottom line. What that line alone carried moves up: the event (Cards), and the
// elapsed time (Tiles). The status word goes: a compact cell's host states the status itself.

function fillCards(cell: HTMLElement, parts: Parts): void {
  if (parts.cfg.compact) {
    cell.append(row(TOP, timePart(parts), modifierPart(parts), eventPart(parts)), sidesPart(parts));
    return;
  }
  cell.append(
    row(TOP, timePart(parts), modifierPart(parts), statusPart(parts)),
    sidesPart(parts),
    row(FOOT, el('span', 'spl-gc-gender'), eventPart(parts), scoreLinePart(parts))
  );
}

function fillTiles(cell: HTMLElement, parts: Parts): void {
  // The elapsed time sits beside the status word, leaving the top line to the event and the clock.
  const lateLabel = parts.data.timeLate ? el('span', 'spl-gc-late', parts.data.timeLate.label) : null;
  if (parts.cfg.compact) {
    cell.append(row(TOP, eventPart(parts), modifierPart(parts), timePart(parts)), sidesPart(parts));
    return;
  }
  cell.append(
    row(TOP, eventPart(parts), timePart(parts, false)),
    sidesPart(parts),
    row(FOOT, statusPart(parts), lateLabel, modifierPart(parts), scoreLinePart(parts))
  );
}

function fillDraw(cell: HTMLElement, parts: Parts): void {
  const label = roundLabel(parts.data);
  const round = label ? el('span', 'spl-gc-round', label) : null;
  if (round && parts.data.roundName) round.title = parts.data.roundName;
  cell.append(
    row('spl-gc-panel', timePart(parts), modifierPart(parts), round),
    row(
      'spl-gc-main',
      sidesPart(parts),
      parts.cfg.compact ? null : row(FOOT, eventPart(parts, false), scoreLinePart(parts), statusPart(parts))
    )
  );
}

const FILL = { cards: fillCards, tiles: fillTiles, draw: fillDraw };

/** Fill a matchUp cell in one of the fixed layouts. The caller has built and classed the cell. */
export function fillLayoutCell(
  cell: HTMLElement,
  data: ScheduleCellData,
  cfg: ScheduleCellConfig,
  helpers: Helpers
): void {
  const layout = cfg.layout && cfg.layout !== 'classic' ? cfg.layout : 'tiles';
  const labels = { ...DEFAULT_LAYOUT_LABELS, ...cfg.layoutLabels };
  const { state, label } = scheduleCellState(data);
  cell.dataset.state = state;
  if (cfg.compact) cell.classList.add('spl-grid-cell--compact');
  // A retained slot can still carry the previous match's elapsed time in the host's cached data.
  const display = state === 'bye' && data.timeLate ? { ...data, timeLate: undefined } : data;
  FILL[layout](cell, { data: display, cfg, labels, state, statusText: label ? (labels[label] ?? '') : '', helpers });
}
