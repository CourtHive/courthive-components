/**
 * Queue board — the board. Draws a `QueueBoard` (from `buildQueueModel`) as three columns and reports what the
 * operator does: an action on a card, a sort change, a column switch. It writes nothing.
 *
 * - **Phone (the board under 720px wide):** one column at a time, chosen with a tab switch that shows each column's
 *   count. It opens on On court, remembers the last column chosen (`storageKey`), and follows a horizontal swipe. A
 *   dot on a hidden column's tab marks a change there; the view doesn't jump to it.
 * - **Laptop:** three columns.
 * - **Above 1440px:** the app's left and right panels, when given, beside the columns. Each collapses; the choice is
 *   remembered.
 *
 * Widths are the board's own (a container query), not the window's, so it behaves the same in a pane or full screen.
 * An update keeps each column's scroll position and the focused control; a card that changes place slides there.
 */
import { buildQueueCard, type QueueActionHandler, type QueueProgressRenderer } from './queueCard';
import { queueLabels, type QueueBoardLabels } from './queueLabels';
import { ALL_GROUP, UNASSIGNED_GROUP } from './queueModel';

// constants and types
import type { QueueBoard, QueueColumn, QueueColumnKey, QueueSort } from './types';
import type { Composition } from '../../types';

import './queue-board.css';

const COLUMN_KEYS: QueueColumnKey[] = ['waiting', 'onCourt', 'completed'];
const DEFAULT_COLUMN: QueueColumnKey = 'onCourt';
const SWIPE_PX = 60;
const ARIA_LABEL = 'aria-label';

export type QueuePanelSide = 'left' | 'right';

export interface QueueBoardOptions {
  labels?: Partial<QueueBoardLabels>;
  onAction: QueueActionHandler;
  onSortChange?: (column: QueueColumnKey, sort: QueueSort) => void;
  /** Draws an On court card's progress; without it the slot shows only the time left. */
  renderProgress?: QueueProgressRenderer;
  /** Panels the app fills, shown above 1440px. */
  panels?: Partial<Record<QueuePanelSide, HTMLElement>>;
  /** Remembers the phone column and the panels' collapse in localStorage under this key. */
  storageKey?: string;
  /** How each card draws its matchUp. Default: the Scoreboard composition, without connectors. */
  composition?: Composition;
}

export interface QueueBoardHandle {
  element: HTMLElement;
  update: (board: QueueBoard) => void;
  /** The column the phone switch shows. */
  setActiveColumn: (column: QueueColumnKey) => void;
  activeColumn: () => QueueColumnKey;
  destroy: () => void;
}

function readStored(key: string | undefined): string | null {
  if (!key) return null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string | undefined, value: string): void {
  if (!key) return;
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage unavailable: the choice lasts for the session
  }
}

function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** What a column shows, so a change can be noticed while it is hidden. */
const signatureOf = (column: QueueColumn) =>
  column.groups
    .map((group) => group.cards.map((card) => `${card.matchUpId}:${card.state}:${card.score ?? ''}`).join(','))
    .join('|');

interface ColumnView {
  section: HTMLElement;
  count: HTMLElement;
  sort: HTMLSelectElement;
  list: HTMLElement;
  tab: HTMLButtonElement;
  tabCount: HTMLElement;
  signature?: string;
}

/** Where each card sits, by matchUpId; empty for a column that is not drawn. */
function cardTops(list: HTMLElement): Map<string, number> {
  const tops = new Map<string, number>();
  for (const card of list.querySelectorAll<HTMLElement>('.chc-queue-card')) {
    const rect = card.getBoundingClientRect();
    if (rect.height && card.dataset.matchUpId) tops.set(card.dataset.matchUpId, rect.top);
  }
  return tops;
}

/** A card that changed place slides from where it was, so the eye can follow it. Not under reduced motion. */
function slideMoved(list: HTMLElement, before: Map<string, number>): void {
  if (!before.size || globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  for (const card of list.querySelectorAll<HTMLElement>('.chc-queue-card')) {
    const was = before.get(card.dataset.matchUpId ?? '');
    if (was === undefined) continue;
    const delta = was - card.getBoundingClientRect().top;
    if (Math.abs(delta) < 1 || typeof card.animate !== 'function') continue;
    card.dataset.moved = 'true';
    const slide = card.animate([{ transform: `translateY(${delta}px)` }, { transform: 'none' }], {
      duration: 220,
      easing: 'ease-out'
    });
    slide.onfinish = () => delete card.dataset.moved;
  }
}

export function createQueueBoard(options: QueueBoardOptions): QueueBoardHandle {
  const labels = queueLabels(options.labels);
  const root = el('div', 'chc-queue');
  const stored = readStored(options.storageKey) as QueueColumnKey | null;
  let active: QueueColumnKey = stored && COLUMN_KEYS.includes(stored) ? stored : DEFAULT_COLUMN;

  const tabs = el('div', 'chc-queue__switch');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute(ARIA_LABEL, labels.columnSwitch);
  const body = el('div', 'chc-queue__body');
  const columnsEl = el('div', 'chc-queue__columns');
  root.append(tabs, body);

  const views = new Map<QueueColumnKey, ColumnView>();
  for (const key of COLUMN_KEYS) views.set(key, buildColumn(key));

  function buildColumn(key: QueueColumnKey): ColumnView {
    const section = el('section', 'chc-queue__column');
    section.dataset.column = key;
    section.id = `chc-queue-${key}-${Math.random().toString(36).slice(2, 8)}`;
    section.setAttribute('role', 'tabpanel');
    const header = el('header', 'chc-queue__column-head');
    const title = el('h3', 'chc-queue__column-title', labels.columns[key]);
    const count = el('span', 'chc-queue__count', '0');
    title.appendChild(count);
    const sort = document.createElement('select');
    sort.className = 'chc-queue__sort';
    sort.setAttribute(ARIA_LABEL, `${labels.columns[key]}: ${labels.sort}`);
    sort.addEventListener('change', () => options.onSortChange?.(key, sort.value as QueueSort));
    header.append(title, sort);
    const list = el('div', 'chc-queue__list');
    section.append(header, list);
    columnsEl.appendChild(section);

    const tab = el('button', 'chc-queue__tab') as HTMLButtonElement;
    tab.type = 'button';
    tab.dataset.column = key;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', section.id);
    const tabCount = el('span', 'chc-queue__tab-count', '0');
    tab.append(el('span', 'chc-queue__tab-label', labels.columns[key]), tabCount);
    tab.addEventListener('click', () => setActiveColumn(key));
    tabs.appendChild(tab);
    return { section, count, sort, list, tab, tabCount };
  }

  function panelFor(side: QueuePanelSide): HTMLElement | undefined {
    const content = options.panels?.[side];
    if (!content) return undefined;
    const panel = el('aside', 'chc-queue__panel');
    panel.dataset.side = side;
    const key = options.storageKey ? `${options.storageKey}:panel:${side}` : undefined;
    const toggle = el('button', 'chc-queue__panel-toggle') as HTMLButtonElement;
    toggle.type = 'button';
    const holder = el('div', 'chc-queue__panel-body');
    holder.appendChild(content);
    const setOpen = (open: boolean) => {
      panel.dataset.open = String(open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? labels.hidePanel : labels.showPanel;
      writeStored(key, String(open));
    };
    toggle.addEventListener('click', () => setOpen(panel.dataset.open !== 'true'));
    panel.append(toggle, holder);
    setOpen(readStored(key) !== 'false');
    return panel;
  }

  const left = panelFor('left');
  const right = panelFor('right');
  for (const part of [left, columnsEl, right]) if (part) body.appendChild(part);

  function isNarrow(): boolean {
    return getComputedStyle(tabs).display !== 'none';
  }

  function paintActive(): void {
    root.dataset.activeColumn = active;
    for (const [key, view] of views) {
      const selected = key === active;
      view.tab.setAttribute('aria-selected', String(selected));
      view.tab.tabIndex = selected ? 0 : -1;
      if (selected) delete view.tab.dataset.changed;
      paintTabName(key, view);
    }
  }

  function paintTabName(key: QueueColumnKey, view: ColumnView): void {
    const changed = view.tab.dataset.changed === 'true' ? `, ${labels.changed}` : '';
    view.tab.setAttribute(ARIA_LABEL, `${labels.columns[key]}: ${view.tabCount.textContent}${changed}`);
  }

  function setActiveColumn(column: QueueColumnKey): void {
    active = column;
    writeStored(options.storageKey, column);
    paintActive();
  }

  tabs.addEventListener('keydown', (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const next = COLUMN_KEYS[(COLUMN_KEYS.indexOf(active) + step + COLUMN_KEYS.length) % COLUMN_KEYS.length];
    setActiveColumn(next);
    views.get(next)?.tab.focus();
  });

  let swipeFrom: { x: number; y: number } | undefined;
  const onPointerDown = (event: PointerEvent) => {
    swipeFrom = { x: event.clientX, y: event.clientY };
    // The release belongs to the swipe wherever it lands, inside the columns or past their edge.
    if (isNarrow()) columnsEl.setPointerCapture?.(event.pointerId);
  };
  const onPointerUp = (event: PointerEvent) => {
    const from = swipeFrom;
    swipeFrom = undefined;
    if (!from || !isNarrow()) return;
    const dx = event.clientX - from.x;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(event.clientY - from.y) > Math.abs(dx)) return;
    const index = COLUMN_KEYS.indexOf(active) + (dx < 0 ? 1 : -1);
    if (index >= 0 && index < COLUMN_KEYS.length) setActiveColumn(COLUMN_KEYS[index]);
  };
  // A cancelled pointer (the browser took the gesture: a scroll, a native drag) is no swipe.
  const onPointerCancel = () => {
    swipeFrom = undefined;
  };
  columnsEl.addEventListener('pointerdown', onPointerDown);
  columnsEl.addEventListener('pointerup', onPointerUp);
  columnsEl.addEventListener('pointercancel', onPointerCancel);

  function groupLabel(key: string, label: string): string {
    if (key === UNASSIGNED_GROUP) return labels.unassigned;
    return key === ALL_GROUP ? '' : label;
  }

  function fillColumn(view: ColumnView, column: QueueColumn): void {
    view.count.textContent = String(column.count);
    view.tabCount.textContent = String(column.count);
    view.sort.replaceChildren(
      ...column.sorts.map((sort) => {
        const option = document.createElement('option');
        option.value = sort;
        option.textContent = labels.sorts[sort];
        option.selected = sort === column.sort;
        return option;
      })
    );
    const scrollTop = view.list.scrollTop;
    const before = cardTops(view.list);
    const cards: HTMLElement[] = [];
    for (const group of column.groups) {
      const heading = groupLabel(group.key, group.label);
      if (heading) cards.push(el('h4', 'chc-queue__group', heading));
      for (const card of group.cards) {
        cards.push(
          buildQueueCard(card, {
            column: column.key,
            labels,
            onAction: options.onAction,
            renderProgress: options.renderProgress,
            composition: options.composition
          })
        );
      }
    }
    if (!column.count) cards.push(el('p', 'chc-queue__empty', labels.empty));
    view.list.replaceChildren(...cards);
    view.list.scrollTop = scrollTop;
    slideMoved(view.list, before);
  }

  /** The focused control, by what it is, so an update can restore it on the rebuilt card. */
  function focusKey(): string | undefined {
    const focused = document.activeElement as HTMLElement | null;
    if (!focused || !root.contains(focused) || !focused.dataset.matchUpId) return undefined;
    return `[data-match-up-id="${CSS.escape(focused.dataset.matchUpId)}"][data-action="${focused.dataset.action ?? ''}"]`;
  }

  function update(board: QueueBoard): void {
    const refocus = focusKey();
    const narrow = isNarrow();
    for (const column of board.columns) {
      const view = views.get(column.key) as ColumnView;
      const signature = signatureOf(column);
      if (narrow && column.key !== active && view.signature !== undefined && view.signature !== signature) {
        view.tab.dataset.changed = 'true';
      }
      view.signature = signature;
      fillColumn(view, column);
    }
    root.dataset.date = board.date;
    paintActive();
    if (refocus) root.querySelector<HTMLElement>(refocus)?.focus();
  }

  paintActive();

  return {
    element: root,
    update,
    setActiveColumn,
    activeColumn: () => active,
    destroy: () => {
      columnsEl.removeEventListener('pointerdown', onPointerDown);
      columnsEl.removeEventListener('pointerup', onPointerUp);
      columnsEl.removeEventListener('pointercancel', onPointerCancel);
      root.remove();
    }
  };
}
