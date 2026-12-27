/**
 * Desk board — one card. Draws a `DeskCard` and reports its actions; it writes nothing.
 */
import type { DeskAction, DeskCard, DeskCardProgress, DeskColumnKey } from './types';
import type { DeskBoardLabels } from './deskLabels';

export type DeskActionHandler = (action: DeskAction, card: DeskCard) => void;

/** Draws a progress bar for an On court card; the board leaves the slot empty when none is given. */
export type DeskProgressRenderer = (progress: DeskCardProgress, card: DeskCard) => HTMLElement | undefined;

export interface DeskCardOptions {
  column: DeskColumnKey;
  labels: DeskBoardLabels;
  onAction: DeskActionHandler;
  renderProgress?: DeskProgressRenderer;
}

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sidesOf(card: DeskCard): HTMLElement {
  const list = el('ul', 'chc-desk-card__sides');
  for (const side of card.sides) {
    const item = el('li', 'chc-desk-card__side');
    if (side.winner) item.classList.add('is-winner');
    if (side.seed !== undefined && side.seed !== '')
      item.appendChild(el('span', 'chc-desk-card__seed', `[${side.seed}]`));
    item.appendChild(el('span', 'chc-desk-card__name', side.label || '—'));
    list.appendChild(item);
  }
  return list;
}

function headOf(card: DeskCard, labels: DeskBoardLabels): HTMLElement {
  const head = el('div', 'chc-desk-card__head');
  const pill = el('span', 'chc-desk-card__state', labels.states[card.state]);
  pill.dataset.state = card.state;
  head.appendChild(pill);
  const where = [card.courtName, card.scheduledTime].filter(Boolean).join(' · ');
  if (where) head.appendChild(el('span', 'chc-desk-card__where', where));
  return head;
}

function scoreOf(card: DeskCard, labels: DeskBoardLabels): HTMLElement | undefined {
  if (!card.score) return undefined;
  const line = el('div', 'chc-desk-card__score');
  if (card.liveScore) line.appendChild(el('span', 'chc-desk-card__live', labels.live));
  line.appendChild(el('span', 'chc-desk-card__score-text', card.score));
  return line;
}

function metaOf(card: DeskCard, labels: DeskBoardLabels): HTMLElement {
  const meta = el('div', 'chc-desk-card__meta', [card.eventName, card.roundName].filter(Boolean).join(' · '));
  if (card.competitiveness) {
    const band = el(
      'span',
      'chc-desk-card__band',
      labels.bands[card.competitiveness.band] ?? card.competitiveness.band
    );
    band.dataset.band = card.competitiveness.band;
    meta.appendChild(band);
  }
  return meta;
}

/** The progress slot: always present on an On court card, filled only when the app supplies a renderer. */
function progressOf(card: DeskCard, options: DeskCardOptions): HTMLElement | undefined {
  if (options.column !== 'onCourt') return undefined;
  const slot = el('div', 'chc-desk-card__progress');
  if (card.progress) {
    slot.dataset.fraction = String(card.progress.fraction);
    if (card.progress.basis) slot.dataset.basis = card.progress.basis;
    const minutes = card.progress.expectedMinutesLeft;
    if (minutes !== undefined) slot.appendChild(el('span', 'chc-desk-card__left', options.labels.minutesLeft(minutes)));
    const bar = options.renderProgress?.(card.progress, card);
    if (bar) slot.appendChild(bar);
  }
  return slot;
}

function actionsOf(card: DeskCard, options: DeskCardOptions): HTMLElement | undefined {
  if (!card.actions.length) return undefined;
  const bar = el('div', 'chc-desk-card__actions');
  for (const action of card.actions) {
    const button = el('button', 'chc-desk-card__action', options.labels.actions[action.kind]) as HTMLButtonElement;
    button.type = 'button';
    button.dataset.action = action.kind;
    button.dataset.matchUpId = card.matchUpId;
    button.disabled = !!action.disabled;
    button.addEventListener('click', () => {
      if (!action.disabled) options.onAction(action, card);
    });
    bar.appendChild(button);
  }
  return bar;
}

export function buildDeskCard(card: DeskCard, options: DeskCardOptions): HTMLElement {
  const root = el('article', 'chc-desk-card');
  root.dataset.matchUpId = card.matchUpId;
  root.dataset.state = card.state;
  const parts = [
    headOf(card, options.labels),
    sidesOf(card),
    scoreOf(card, options.labels),
    metaOf(card, options.labels),
    progressOf(card, options),
    actionsOf(card, options)
  ];
  for (const part of parts) if (part) root.appendChild(part);
  return root;
}
