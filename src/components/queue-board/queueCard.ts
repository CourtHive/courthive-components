/**
 * Queue board — one card. Draws a `QueueCard` and reports its actions; it writes nothing.
 *
 * - **Header:** the card's state and, for a target court, where it goes ("For Court 3"). In Waiting, Move up and Move
 *   down sit at its right as arrows.
 * - **Body:** the matchUp as the structures draw it, with the Scoreboard composition by default: the time (playing time
 *   once live), the court, the event and round, the sides with flags, seeds and the score. A card with no matchUp
 *   falls back to a plain sides list and score.
 * - **Footer:** the progress slot (On court), the competitive band (Completed), and the actions as icons at its right.
 *
 * Every icon button has an accessible name and a `title` with the same words (design standards §8).
 */
import { renderContainer } from '../renderStructure/renderContainer';
import { renderMatchUp } from '../renderStructure/renderMatchUp';
import { compositions } from '../../compositions/compositions';

// constants and types
import type { QueueAction, QueueActionKind, QueueCard, QueueCardProgress, QueueColumnKey } from './types';
import type { QueueBoardLabels } from './queueLabels';
import type { Composition } from '../../types';

export type QueueActionHandler = (action: QueueAction, card: QueueCard) => void;

/** Draws a progress bar for an On court card; the board leaves the slot empty when none is given. */
export type QueueProgressRenderer = (progress: QueueCardProgress, card: QueueCard) => HTMLElement | undefined;

export interface QueueCardOptions {
  column: QueueColumnKey;
  labels: QueueBoardLabels;
  onAction: QueueActionHandler;
  renderProgress?: QueueProgressRenderer;
  /** How the matchUp itself is drawn. Default: Scoreboard. */
  composition?: Composition;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Stroked 24px icons, one path list per action. */
const ICONS: Record<QueueActionKind, string[]> = {
  moveUp: ['M12 19V5', 'M5 12l7-7 7 7'],
  moveDown: ['M12 5v14', 'M19 12l-7 7-7-7'],
  // a pencil: enter the score
  score: ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z'],
  // a bell: call the players to court
  call: ['M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9', 'M13.73 21a2 2 0 0 1-3.46 0'],
  // a court seen from above: pick where it goes
  court: ['M3 5h18v14H3z', 'M12 5v14', 'M7 8v8', 'M17 8v8'],
  // back: send it to Waiting
  uncall: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 0 11H11']
};

const HEADER_ACTIONS = new Set<QueueActionKind>(['moveUp', 'moveDown']);

/** The Scoreboard composition, as a lone card in a view of one day: no connectors, no round footer, no date. */
const DEFAULT_COMPOSITION: Composition = {
  ...compositions.Scoreboard,
  configuration: {
    ...compositions.Scoreboard.configuration,
    connectors: false,
    matchUpFooter: false,
    scheduleInfo: { elapsed: true, eventRound: true, timeOnly: true }
  }
};

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function iconOf(kind: QueueActionKind): SVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('chc-queue-card__icon');
  for (const d of ICONS[kind]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.appendChild(path);
  }
  return svg;
}

function actionButton(action: QueueAction, card: QueueCard, options: QueueCardOptions): HTMLButtonElement {
  const label = options.labels.actions[action.kind];
  const button = el('button', 'chc-queue-card__action') as HTMLButtonElement;
  button.type = 'button';
  button.dataset.action = action.kind;
  button.dataset.matchUpId = card.matchUpId;
  button.setAttribute('aria-label', label);
  button.title = label;
  button.disabled = !!action.disabled;
  button.appendChild(iconOf(action.kind));
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    if (!action.disabled) options.onAction(action, card);
  });
  return button;
}

function actionGroup(actions: QueueAction[], card: QueueCard, options: QueueCardOptions): HTMLElement | undefined {
  if (!actions.length) return undefined;
  const group = el('div', 'chc-queue-card__actions');
  for (const action of actions) group.appendChild(actionButton(action, card, options));
  return group;
}

function headerOf(card: QueueCard, options: QueueCardOptions): HTMLElement {
  const { labels } = options;
  const header = el('header', 'chc-queue-card__header');
  const facts = el('div', 'chc-queue-card__facts');
  const pill = el('span', 'chc-queue-card__state', labels.states[card.state]);
  pill.dataset.state = card.state;
  facts.appendChild(pill);
  // A target court is where the match goes once the court is free, not a placement: said so, not shown as one.
  if (card.targetCourt && card.courtName) {
    const target = el('span', 'chc-queue-card__where', labels.forCourt(card.courtName));
    target.dataset.target = 'true';
    facts.appendChild(target);
  }
  if (card.liveScore) facts.appendChild(el('span', 'chc-queue-card__live', labels.live));
  header.appendChild(facts);
  const moves = actionGroup(
    card.actions.filter((action) => HEADER_ACTIONS.has(action.kind)),
    card,
    options
  );
  if (moves) header.appendChild(moves);
  return header;
}

/** The matchUp a target card draws: no court, so it is not shown as placed there. */
function drawnMatchUp(card: QueueCard): any {
  if (!card.targetCourt) return card.matchUp;
  const schedule = { ...card.matchUp.schedule };
  for (const key of ['courtId', 'courtName', 'venueId', 'venueAbbreviation']) delete schedule[key];
  return { ...card.matchUp, schedule };
}

function plainBody(card: QueueCard): HTMLElement {
  const body = el('div', 'chc-queue-card__plain');
  const list = el('ul', 'chc-queue-card__sides');
  for (const side of card.sides) {
    const item = el('li', 'chc-queue-card__side');
    if (side.winner) item.classList.add('is-winner');
    if (side.seed !== undefined && side.seed !== '')
      item.appendChild(el('span', 'chc-queue-card__seed', `[${side.seed}]`));
    item.appendChild(el('span', 'chc-queue-card__name', side.label || '—'));
    list.appendChild(item);
  }
  body.appendChild(list);
  const meta = [card.scheduledTime, card.courtName, card.eventName, card.roundName].filter(Boolean).join(' · ');
  if (meta) body.appendChild(el('div', 'chc-queue-card__meta', meta));
  if (card.score) body.appendChild(el('div', 'chc-queue-card__score', card.score));
  return body;
}

function bodyOf(card: QueueCard, options: QueueCardOptions): HTMLElement {
  const body = el('div', 'chc-queue-card__body');
  if (!card.matchUp) {
    body.appendChild(plainBody(card));
    return body;
  }
  const composition = options.composition ?? DEFAULT_COMPOSITION;
  const drawn = renderMatchUp({ matchUp: drawnMatchUp(card), composition });
  body.appendChild(renderContainer({ content: drawn, theme: composition.theme }));
  return body;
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

function footerOf(card: QueueCard, options: QueueCardOptions): HTMLElement | undefined {
  const progress = progressOf(card, options);
  const actions = actionGroup(
    card.actions.filter((action) => !HEADER_ACTIONS.has(action.kind)),
    card,
    options
  );
  let band: HTMLElement | undefined;
  if (card.competitiveness) {
    const key = card.competitiveness.band;
    band = el('span', 'chc-queue-card__band', options.labels.bands[key] ?? key);
    band.dataset.band = key;
  }
  if (!progress && !actions && !band) return undefined;
  const footer = el('footer', 'chc-queue-card__footer');
  const info = el('div', 'chc-queue-card__info');
  for (const part of [progress, band]) if (part) info.appendChild(part);
  footer.appendChild(info);
  if (actions) footer.appendChild(actions);
  return footer;
}

export function buildQueueCard(card: QueueCard, options: QueueCardOptions): HTMLElement {
  const root = el('article', 'chc-queue-card');
  root.dataset.matchUpId = card.matchUpId;
  root.dataset.state = card.state;
  for (const part of [headerOf(card, options), bodyOf(card, options), footerOf(card, options)])
    if (part) root.appendChild(part);
  return root;
}
