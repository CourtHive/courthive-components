/**
 * Schedule Grid Cell — Configurable cell renderer for schedule grids.
 *
 * Renders a single cell in a court schedule grid. Supports 3 layout zones
 * (header, body, footer) with configurable field content. Handles matchUp cells,
 * blocked cells, and empty cells.
 *
 * Does NOT handle drag events — those are the consumer's responsibility.
 */

import { renderStatusPill } from '../../renderStructure/renderStatusPill';
import { timeModifierLabels } from '../domain/timeModifierLabels';
import { fillLayoutCell } from './scheduleGridCellLayouts';
import { memberNamesLabel } from '../domain/utils';

// constants and types
import type { ScheduleCellConfig, ScheduleCellData, ScheduleCellSide, ParticipantDisplayConfig } from '../types';
import { matchUpStatusConstants } from 'competition-factory';

import './schedule-grid-cell.css';

const { INCOMPLETE } = matchUpStatusConstants;

const CONFLICT_HIGHLIGHT = 'spl-cell--conflict-highlight';
const COMPLETED_MATCHUP = 'spl-cell--complete';

// ============================================================================
// Default Config
// ============================================================================

export const DEFAULT_SCHEDULE_CELL_CONFIG: ScheduleCellConfig = {
  header: ['time'],
  body: ['eventRound', 'participants'],
  footer: ['score'],
  participantDisplay: {
    nameFormat: 'full',
    showSeed: false,
    showRanking: false,
    showNationality: false,
    boldWinner: true,
    showPotentials: true
  }
};

// ============================================================================
// Main Builder
// ============================================================================

export function buildScheduleGridCell(data: ScheduleCellData, config?: ScheduleCellConfig): HTMLElement {
  const cfg = config ?? DEFAULT_SCHEDULE_CELL_CONFIG;

  const cell = buildCell(data, cfg);
  // Every kind of cell carries the layout, so a booking or an open slot is drawn to match its neighbours.
  const layout = cfg.layout ?? 'classic';
  if (layout !== 'classic') cell.classList.add('spl-grid-cell--layout', `spl-grid-cell--${layout}`);
  return cell;
}

function buildCell(data: ScheduleCellData, cfg: ScheduleCellConfig): HTMLElement {
  if (data.isBlocked) return buildBlockedCell(data);
  if (data.isReserved) return buildReservedCell(data);
  if (data.matchUpId) return buildMatchUpCell(data, cfg);
  return buildEmptyCell();
}

// ============================================================================
// Reserved Cell
// ============================================================================

/**
 * A court slot taken by another facility-sharing tournament the viewer can't author. Opaque and
 * read-only — shows only "Reserved" plus whatever slim label the consumer passes (tournament name,
 * time). Never renders participants/scores. The consumer is responsible for NOT wiring drag/move on it.
 */
function buildReservedCell(data: ScheduleCellData): HTMLElement {
  const cell = document.createElement('div');
  cell.className = 'spl-grid-cell spl-cell--reserved';
  cell.dataset.reserved = 'true';

  const label = document.createElement('div');
  label.className = 'spl-grid-cell__reserved-label';

  const typeEl = document.createElement('div');
  typeEl.className = 'spl-grid-cell__reserved-type';
  typeEl.textContent = 'Reserved';
  label.appendChild(typeEl);

  const name = data.reservation?.tournamentName;
  if (name) {
    const nameEl = document.createElement('div');
    nameEl.className = 'spl-grid-cell__reserved-name';
    nameEl.textContent = name;
    label.appendChild(nameEl);
  }

  const time = data.reservation?.scheduledTime ?? data.schedule?.scheduledTime;
  if (time) {
    const timeEl = document.createElement('div');
    timeEl.className = 'spl-grid-cell__reserved-time';
    timeEl.textContent = time;
    label.appendChild(timeEl);
  }

  cell.appendChild(label);
  return cell;
}

// ============================================================================
// Blocked Cell
// ============================================================================

function buildBlockedCell(data: ScheduleCellData): HTMLElement {
  const cell = document.createElement('div');
  cell.className = 'spl-grid-cell spl-cell--blocked';

  const bookingType = data.booking?.bookingType || 'BLOCKED';
  cell.dataset.bookingType = bookingType;

  const label = document.createElement('div');
  label.className = 'spl-grid-cell__block-label';

  const typeEl = document.createElement('div');
  typeEl.className = 'spl-grid-cell__block-type';
  typeEl.textContent = bookingType;
  label.appendChild(typeEl);

  if (data.booking?.rowCount) {
    const rowsEl = document.createElement('div');
    rowsEl.className = 'spl-grid-cell__block-rows';
    rowsEl.textContent = `${data.booking.rowCount} rows`;
    label.appendChild(rowsEl);
  }

  if (data.booking?.notes) {
    const notesEl = document.createElement('div');
    notesEl.className = 'spl-grid-cell__block-notes';
    notesEl.textContent = data.booking.notes;
    label.appendChild(notesEl);
  }

  // NOTE: dormant as of 2026-06-01 — no production consumer populates
  // `booking.registrations`. PRACTICE bookings are time-windowed; cells
  // have fixed row positions; the Now/Live strip uses its own banner
  // path (`ActiveStripCourtBlock.detail`). Kept available so a future
  // surface that materializes PRACTICE bookings as cells gets correct
  // rendering for free. See the field doc in `types.ts` for context.
  const registrations = data.booking?.registrations ?? [];
  if (registrations.length) {
    const regsEl = document.createElement('ul');
    regsEl.className = 'spl-grid-cell__block-registrations';
    for (const entry of registrations) {
      const item = document.createElement('li');
      item.className = 'spl-grid-cell__block-registration';
      item.textContent = entry;
      regsEl.appendChild(item);
    }
    label.appendChild(regsEl);
  }

  cell.appendChild(label);
  return cell;
}

// ============================================================================
// Empty Cell
// ============================================================================

function buildEmptyCell(): HTMLElement {
  const cell = document.createElement('div');
  cell.className = 'spl-grid-cell spl-cell--empty';
  return cell;
}

// ============================================================================
// MatchUp Cell
// ============================================================================

function buildMatchUpCell(data: ScheduleCellData, cfg: ScheduleCellConfig): HTMLElement {
  const cell = document.createElement('div');
  cell.className = 'spl-grid-cell';

  // Data attributes
  cell.dataset.matchupId = data.matchUpId;
  if (data.drawId) cell.dataset.drawId = data.drawId;
  if (data.gender) cell.dataset.gender = data.gender;

  // Status modifier classes
  applyStatusClasses(cell, data);

  // A fixed layout fills the cell itself; the zones below are the classic cell's.
  if (cfg.layout && cfg.layout !== 'classic') {
    fillLayoutCell(cell, data, cfg, { formatName });
    attachConflictHover(cell, data);
    return cell;
  }

  // Header zone
  if (cfg.header.length) {
    const header = document.createElement('div');
    header.className = 'spl-grid-cell__header';
    renderFields(header, cfg.header, data, cfg);
    cell.appendChild(header);
  }

  // Body zone
  if (cfg.body.length) {
    const body = document.createElement('div');
    body.className = 'spl-grid-cell__body';
    renderFields(body, cfg.body, data, cfg);
    cell.appendChild(body);
  }

  // Footer zone
  if (cfg.footer.length) {
    const footer = document.createElement('div');
    footer.className = 'spl-grid-cell__footer';
    renderFields(footer, cfg.footer, data, cfg);
    cell.appendChild(footer);
  }

  attachConflictHover(cell, data);
  return cell;
}

/** Hovering a cell with schedule issues highlights it and every cell its issues name. */
function attachConflictHover(cell: HTMLElement, data: ScheduleCellData): void {
  if (data.issueIds?.length) {
    cell.addEventListener('mouseenter', () => {
      cell.classList.add(CONFLICT_HIGHLIGHT);
      for (const id of data.issueIds) {
        const related = document.querySelectorAll(`[data-matchup-id="${id}"]`);
        related.forEach((el) => el.classList.add(CONFLICT_HIGHLIGHT));
      }
    });
    cell.addEventListener('mouseleave', () => {
      cell.classList.remove(CONFLICT_HIGHLIGHT);
      for (const id of data.issueIds) {
        const related = document.querySelectorAll(`[data-matchup-id="${id}"]`);
        related.forEach((el) => el.classList.remove(CONFLICT_HIGHLIGHT));
      }
    });
  }
}

// ============================================================================
// Status Classes
// ============================================================================

function applyStatusClasses(cell: HTMLElement, data: ScheduleCellData): void {
  const status = data.matchUpStatus?.toUpperCase();

  if (status === 'COMPLETED') cell.classList.add(COMPLETED_MATCHUP);
  else if (status === 'RETIRED') cell.classList.add(COMPLETED_MATCHUP);
  else if (status === 'DEFAULTED') cell.classList.add(COMPLETED_MATCHUP);
  else if (status === 'WALKOVER') cell.classList.add(COMPLETED_MATCHUP);
  else if (status === 'IN_PROGRESS') cell.classList.add('spl-cell--inprogress');
  else if (status === 'ABANDONED') cell.classList.add('spl-cell--abandoned');
  else if (status === 'CANCELLED') cell.classList.add('spl-cell--cancelled');
  else if (status === 'DOUBLE_WALKOVER') cell.classList.add('spl-cell--double-walkover');

  // Schedule state from proConflicts — accept both prefixed ("SCHEDULE_ERROR")
  // and raw factory values ("ERROR", "CONFLICT", "WARNING", "ISSUE")
  const schedState = data.scheduleState?.toUpperCase();
  if (schedState === 'SCHEDULE_ERROR' || schedState === 'ERROR') cell.classList.add('spl-cell--error');
  else if (schedState === 'SCHEDULE_CONFLICT' || schedState === 'CONFLICT') cell.classList.add('spl-cell--conflict');
  else if (schedState === 'SCHEDULE_WARNING' || schedState === 'WARNING') cell.classList.add('spl-cell--warning');
  else if (schedState === 'SCHEDULE_ISSUE' || schedState === 'ISSUE') cell.classList.add('spl-cell--issue');

  if (data.issueType === 'DOUBLE_BOOKING' || data.issueType === 'courtDoubleBooking')
    cell.classList.add('spl-cell--double-booking');
}

// ============================================================================
// Field Rendering
// ============================================================================

function renderFields(
  container: HTMLElement,
  fields: ScheduleCellConfig['header'],
  data: ScheduleCellData,
  cfg: ScheduleCellConfig
): void {
  for (const field of fields) {
    const el = renderField(field, data, cfg);
    if (el) container.appendChild(el);
  }
}

function renderField(field: string, data: ScheduleCellData, cfg: ScheduleCellConfig): HTMLElement | null {
  switch (field) {
    case 'time':
      return renderTime(data, cfg);
    case 'eventRound':
      return renderEventRound(data);
    case 'participants':
      return renderParticipants(data, cfg.participantDisplay);
    case 'score': {
      const score = renderScore(data);
      if (
        data.matchUpStatus?.toUpperCase() === INCOMPLETE &&
        ![cfg.header, cfg.body, cfg.footer].some((fields) => fields.includes('matchUpStatus'))
      ) {
        const pill = renderStatusPill({ matchUpStatus: INCOMPLETE });
        if (!score) return pill;
        score.append(' ', pill);
      }
      return score;
    }
    case 'matchUpStatus':
      return renderMatchUpStatus(data);
    case 'matchUpFormat':
      return renderMatchUpFormat(data);
    case 'umpire':
      return renderUmpire(data);
    default:
      return null;
  }
}

// ── Time ──

function renderTime(data: ScheduleCellData, cfg: ScheduleCellConfig): HTMLElement | null {
  const labels = timeModifierLabels(data.schedule, cfg.timeModifierLabels);
  if (!labels) return null;
  const { compact, time, courtAnnotation, title } = labels;

  const el = document.createElement('div');
  el.className = 'spl-grid-cell__time';

  if (compact.length) {
    const modifierText = document.createElement('span');
    modifierText.className = 'spl-grid-cell__time-modifiers';
    modifierText.textContent = compact.join(' · ');
    el.append(modifierText);
  }
  if (time) {
    // Keep the clock readable in both LTR and RTL layouts.
    const clock = document.createElement('bdi');
    clock.dir = 'ltr';
    clock.textContent = time;
    if (compact.length) el.append(document.createTextNode(' '));
    el.append(clock);
  }

  if (courtAnnotation) {
    // Court annotations are user-authored notes, not time-modifier enums.
    const anno = document.createElement('span');
    anno.className = 'spl-grid-cell__court-annotation';
    anno.textContent = ` ${courtAnnotation}`;
    el.appendChild(anno);
  }

  // A single description also exposes anything visually ellipsized in a narrow court column.
  el.title = title;
  el.setAttribute('role', 'note');
  el.setAttribute('aria-label', el.title);

  return el;
}

// ── Event / Round ──

function renderEventRound(data: ScheduleCellData): HTMLElement | null {
  const parts = [data.eventName, data.roundName].filter(Boolean);
  if (!parts.length) return null;

  const el = document.createElement('div');
  el.className = 'spl-grid-cell__event-round';
  el.textContent = parts.join(' ');
  return el;
}

// ── Participants ──

function renderParticipants(data: ScheduleCellData, displayConfig?: ParticipantDisplayConfig): HTMLElement | null {
  const dc = displayConfig ?? DEFAULT_SCHEDULE_CELL_CONFIG.participantDisplay;
  const container = document.createElement('div');
  container.className = 'spl-grid-cell__participants';

  const sides = data.sides || [];

  // Check if this is a BYE matchUp
  const isBye = data.matchUpStatus?.toUpperCase() === 'BYE';
  const hasByeSide = sides.some((s) => s.bye);

  if (sides.length === 0 && dc.showPotentials !== false && data.potentialParticipants?.length) {
    // Show potential participants
    for (let i = 0; i < data.potentialParticipants.length; i++) {
      if (i > 0) container.appendChild(buildVsDivider());
      const potentials = data.potentialParticipants[i];
      const names = potentials.map((p: any) => p?.participantName || 'TBD').join(' / ');
      const el = document.createElement('div');
      el.className = 'spl-grid-cell__side spl-grid-cell__potential';
      el.textContent = names || 'TBD';
      container.appendChild(el);
    }
    return container;
  }

  if (sides.length === 0) return null;

  for (let i = 0; i < sides.length; i++) {
    const side = sides[i];
    if (side.bye) {
      // Render BYE marker
      container.appendChild(buildByeMarker());
    } else {
      if (i > 0 && !sides[i - 1]?.bye) container.appendChild(buildVsDivider());
      container.appendChild(buildSideElement(side, data, dc, side.sideNumber ?? i + 1));
    }
  }

  // If BYE matchUp with only one real side, show BYE as the "other" side
  if ((isBye || hasByeSide) && sides.length === 1 && !sides[0].bye) {
    container.appendChild(buildByeMarker());
  }

  return container;
}

function buildSideElement(
  side: ScheduleCellSide,
  data: ScheduleCellData,
  dc: ParticipantDisplayConfig,
  sideNumber: number
): HTMLElement {
  const sideEl = document.createElement('div');
  sideEl.className = 'spl-grid-cell__side';

  const nameSpan = document.createElement('span');
  nameSpan.className = 'spl-grid-cell__name';

  const name = formatName(side.participantName, dc.nameFormat);
  let text = name || 'TBD';

  if (dc.showSeed && side.seedNumber) {
    text += ` [${side.seedNumber}]`;
  }
  if (dc.showRanking && side.ranking) {
    text += ` (#${side.ranking})`;
  }
  if (dc.showNationality && side.nationality) {
    text += ` ${side.nationality}`;
  }

  nameSpan.textContent = text;

  // A doubles side shows `Phoebus/Smith` — family names, because that is all the
  // PAIR participant's own name contains. The full names go in a tooltip rather
  // than in the cell: the grid is dense and adding given names (or initials) to
  // every doubles cell costs a column of width on every row to answer a question
  // the operator asks occasionally.
  const memberNames = memberNamesLabel(side);
  if (memberNames) nameSpan.title = memberNames;

  // Bold winner
  if (dc.boldWinner !== false && data.winningSide === sideNumber) {
    nameSpan.style.fontWeight = 'bold';
  }

  sideEl.appendChild(nameSpan);

  // Team name (for individual matchUps within a tie/team event)
  if (side.teamName) {
    const teamEl = document.createElement('div');
    teamEl.className = 'spl-grid-cell__team-name';
    teamEl.textContent = side.teamName;
    sideEl.appendChild(teamEl);
  }

  return sideEl;
}

function buildByeMarker(): HTMLElement {
  const el = document.createElement('div');
  el.className = 'spl-grid-cell__bye';
  el.textContent = 'BYE';
  return el;
}

function buildVsDivider(): HTMLElement {
  const vs = document.createElement('div');
  vs.className = 'spl-grid-cell__vs';
  vs.textContent = 'vs.';
  return vs;
}

function formatName(name: string | undefined, format?: string): string {
  if (!name) return '';

  switch (format) {
    case 'last': {
      // Take last name (first token if "LastName, First" or last token if "First Last")
      if (name.includes(',')) return name.split(',')[0].trim();
      const parts = name.trim().split(/\s+/);
      return parts.at(-1);
    }
    case 'lastFirst': {
      if (name.includes(',')) return name.trim(); // already "Last, First"
      const parts = name.trim().split(/\s+/);
      if (parts.length < 2) return name;
      return `${parts.at(-1)}, ${parts.slice(0, -1).join(' ')}`;
    }
    case 'firstLast': {
      if (!name.includes(',')) return name.trim(); // already "First Last"
      const [last, ...rest] = name.split(',');
      return `${rest.join(',').trim()} ${last.trim()}`;
    }
    case 'full':
    default:
      return name;
  }
}

// ── Score ──

/**
 * The badge an irregular ending puts beside its score. A retirement, default or abandonment usually carries the
 * score at the moment it ended, and showing that score alone reads as a completed result.
 *
 * The badge sits on the side that left (CA, 2026-10-26): the score is written from side 1's perspective, so
 * `RET 0-2` when side 1 retired and `2-0 RET` when side 2 did. For a retirement or default that is the side that
 * did not win; an abandonment has no winner, and its badge goes first.
 */
const ENDING_BADGES: Record<string, string> = {
  RETIRED: 'RET',
  DEFAULTED: 'DEF',
  ABANDONED: 'ABN',
  DOUBLE_DEFAULT: 'DEF'
};

// some score strings already end in the marker (`4-6 2-1 RET.`), others do not (`0-2`): badge both the same way
const TRAILING_ENDING = /\s*\b(?:RET|DEF|ABN|ABD)\.?\s*$/i;

function renderScore(data: ScheduleCellData): HTMLElement | null {
  const score = data.score?.scoreStringSide1;
  const status = data.matchUpStatus?.toUpperCase();

  // Show status text for walkover/default/retired etc.
  const statusText =
    status === 'WALKOVER'
      ? 'WALKOVER'
      : status === 'DEFAULTED'
        ? 'DEFAULT'
        : status === 'RETIRED'
          ? 'RET.'
          : status === 'DOUBLE_WALKOVER'
            ? 'D.W/O'
            : status === 'ABANDONED'
              ? 'ABN.'
              : null;

  if (!score && !statusText) return null;

  const el = document.createElement('div');
  el.className = 'spl-grid-cell__score';
  const badge = score && status ? ENDING_BADGES[status] : undefined;
  if (badge) {
    const tag = document.createElement('span');
    tag.className = 'spl-grid-cell__score-ending';
    tag.textContent = badge;
    tag.title = data.matchUpStatus?.replaceAll('_', ' ').toLowerCase() ?? '';
    const text = score.replace(TRAILING_ENDING, '');
    const exitSide = data.winningSide === 1 || data.winningSide === 2 ? 3 - data.winningSide : undefined;
    if (exitSide === 2) el.append(`${text} `, tag);
    else el.append(tag, ` ${text}`);
  } else {
    el.textContent = score || statusText || '';
  }
  return el;
}

// ── MatchUp Status ──

function renderMatchUpStatus(data: ScheduleCellData): HTMLElement | null {
  if (!data.matchUpStatus) return null;
  const status = data.matchUpStatus.toUpperCase();
  if (status === INCOMPLETE) return renderStatusPill({ matchUpStatus: INCOMPLETE });

  const el = document.createElement('div');
  el.className = 'spl-grid-cell__status-badge';

  if (status === 'IN_PROGRESS') {
    el.textContent = 'LIVE';
    el.classList.add('spl-grid-cell__status-badge--live');
  } else if (status === 'COMPLETED' || status === 'RETIRED' || status === 'DEFAULTED' || status === 'WALKOVER') {
    el.textContent = 'DONE';
    el.classList.add('spl-grid-cell__status-badge--done');
  } else {
    el.textContent = data.matchUpStatus.replaceAll('_', ' ');
  }

  return el;
}

// ── MatchUp Format ──

function renderMatchUpFormat(data: ScheduleCellData): HTMLElement | null {
  if (!data.matchUpFormat) return null;

  const el = document.createElement('div');
  el.className = 'spl-grid-cell__format';
  el.textContent = data.matchUpFormat;
  return el;
}

// ── Umpire ──

function renderUmpire(data: ScheduleCellData): HTMLElement | null {
  if (!data.umpire) return null;

  const el = document.createElement('div');
  el.className = 'spl-grid-cell__umpire';
  el.textContent = data.umpire;
  return el;
}

// ============================================================================
// Data Mapper — factory matchUp → ScheduleCellData
// ============================================================================

/**
 * Maps a factory hydrated matchUp object to the flat ScheduleCellData shape.
 * Handles sides[].participant.participantName nesting, schedule.* extraction, etc.
 */
export function mapMatchUpToCellData(matchUp: any): ScheduleCellData {
  if (!matchUp) return { matchUpId: '' };

  // Handle blocked cells
  if (matchUp.isBlocked) {
    return {
      matchUpId: '',
      isBlocked: true,
      booking: matchUp.booking
    };
  }

  const sides: ScheduleCellSide[] = (matchUp.sides || []).map((s: any, i: number) => ({
    sideNumber: s.sideNumber ?? i + 1,
    participantName: s.participant?.participantName ?? s.participantName,
    participantId: s.participantId ?? s.participant?.participantId,
    seedNumber: s.seedValue ?? s.seedNumber,
    ranking: s.ranking,
    nationality: s.participant?.nationalityCode ?? s.participant?.person?.nationalityCode ?? s.nationalityCode,
    teamName: s.teamParticipant?.participantName ?? s.teamName,
    individualParticipants: s.participant?.individualParticipants,
    bye: s.bye || undefined
  }));

  return {
    matchUpId: matchUp.matchUpId,
    drawId: matchUp.drawId,
    eventName: matchUp.eventName,
    roundName: matchUp.roundName,
    abbreviatedRoundName: matchUp.abbreviatedRoundName,
    matchUpFormat: matchUp.matchUpFormat,
    matchUpType: matchUp.matchUpType,
    matchUpStatus: matchUp.matchUpStatus,
    winningSide: matchUp.winningSide,
    gender: matchUp.gender ?? matchUp.eventGender,
    sides,
    potentialParticipants: matchUp.potentialParticipants,
    schedule: matchUp.schedule
      ? {
          scheduledTime: matchUp.schedule.scheduledTime,
          startTime: matchUp.schedule.startTime,
          timeModifiers: matchUp.schedule.timeModifiers,
          courtAnnotation: matchUp.schedule.courtAnnotation,
          courtId: matchUp.schedule.courtId,
          courtOrder: matchUp.schedule.courtOrder,
          venueId: matchUp.schedule.venueId,
          calledAt: matchUp.schedule.calledAt
        }
      : undefined,
    score: matchUp.score
      ? {
          scoreStringSide1: matchUp.score.scoreStringSide1,
          scoreStringSide2: matchUp.score.scoreStringSide2,
          sets: matchUp.score.sets
        }
      : undefined,
    umpire: matchUp.umpire?.participantName ?? matchUp.umpireName,
    scheduleState: matchUp.scheduleState,
    issueType: matchUp.issueType,
    issueIds: matchUp.issueIds
  };
}
