/**
 * Queue board — one card. Draws a `QueueCard` and reports its actions; it writes nothing.
 */
import type { QueueAction, QueueCard, QueueCardProgress, QueueColumnKey } from './types';
import type { QueueBoardLabels } from './queueLabels';

export type QueueActionHandler = (action: QueueAction, card: QueueCard) => void;

/** Draws a progress bar for an On court card; the board leaves the slot empty when none is given. */
export type QueueProgressRenderer = (progress: QueueCardProgress, card: QueueCard) => HTMLElement | undefined;

export interface QueueCardOptions {
  column: QueueColumnKey;
  labels: QueueBoardLabels;
  onAction: QueueActionHandler;
  renderProgress?: QueueProgressRenderer;
}

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function sidesOf(card: QueueCard): HTMLElement {
  const list = el('ul', 'chc-queue-card__sides');
  for (const side of card.sides) {
    const item = el('li', 'chc-queue-card__side');
    if (side.winner) item.classList.add('is-winner');
    if (side.seed !== undefined && side.seed !== '')
      item.appendChild(el('span', 'chc-queue-card__seed', `[${side.seed}]`));
    item.appendChild(el('span', 'chc-queue-card__name', side.label || '—'));
    list.appendChild(item);
  }
  return list;
}

function headOf(card: QueueCard, labels: QueueBoardLabels): HTMLElement {
  const head = el('div', 'chc-queue-card__head');
  const pill = el('span', 'chc-queue-card__state', labels.states[card.state]);
  pill.dataset.state = card.state;
  head.appendChild(pill);
  // A target court is where the match goes once the court is free, not a placement: said so, not shown as one.
  const court = card.courtName && card.targetCourt ? labels.forCourt(card.courtName) : card.courtName;
  const where = [court, card.scheduledTime].filter(Boolean).join(' · ');
  if (where) {
    const span = el('span', 'chc-queue-card__where', where);
    if (card.targetCourt) span.dataset.target = 'true';
    head.appendChild(span);
  }
  return head;
}

function scoreOf(card: QueueCard, labels: QueueBoardLabels): HTMLElement | undefined {
  if (!card.score) return undefined;
  const line = el('div', 'chc-queue-card__score');
  if (card.liveScore) line.appendChild(el('span', 'chc-queue-card__live', labels.live));
  line.appendChild(el('span', 'chc-queue-card__score-text', card.score));
  return line;
}

function metaOf(card: QueueCard, labels: QueueBoardLabels): HTMLElement {
  const meta = el('div', 'chc-queue-card__meta', [card.eventName, card.roundName].filter(Boolean).join(' · '));
  if (card.competitiveness) {
    const band = el(
      'span',
      'chc-queue-card__band',
      labels.bands[card.competitiveness.band] ?? card.competitiveness.band
    );
    band.dataset.band = card.competitiveness.band;
    meta.appendChild(band);
  }
  return meta;
}

/** The progress slot: always present on an On court card, filled only when the app supplies a renderer. */
function progressOf(card: QueueCard, options: QueueCardOptions): HTMLElement | undefined {
  if (options.column !== 'onCourt') return undefined;
  const slot = el('div', 'chc-queue-card__progress');
  if (card.progress) {
    slot.dataset.fraction = String(card.progress.fraction);
    if (card.progress.basis) slot.dataset.basis = card.progress.basis;
    const minutes = card.progress.expectedMinutesLeft;
    if (minutes !== undefined)
      slot.appendChild(el('span', 'chc-queue-card__left', options.labels.minutesLeft(minutes)));
    const bar = options.renderProgress?.(card.progress, card);
    if (bar) slot.appendChild(bar);
  }
  return slot;
}

function actionsOf(card: QueueCard, options: QueueCardOptions): HTMLElement | undefined {
  if (!card.actions.length) return undefined;
  const bar = el('div', 'chc-queue-card__actions');
  for (const action of card.actions) {
    const button = el('button', 'chc-queue-card__action', options.labels.actions[action.kind]) as HTMLButtonElement;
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

export function buildQueueCard(card: QueueCard, options: QueueCardOptions): HTMLElement {
  const root = el('article', 'chc-queue-card');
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
