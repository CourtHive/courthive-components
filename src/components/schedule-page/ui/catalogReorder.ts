/**
 * MatchUp Catalog — reordering cards within a time group.
 *
 * Enabled per card by the catalog when it is grouped by time and the consumer supplied
 * `onCatalogReorder`. A card in a time group can be dragged before or after another card in the SAME
 * group (anywhere on the group's body past its last card means the end), or moved one place with
 * Alt+ArrowUp / Alt+ArrowDown from its body button. A drop on another group is refused.
 *
 * The catalog never reorders itself: a move is reported as the block's new order and the consumer
 * pushes a new catalog, which rebuilds the cards. Keyboard focus follows the moved card across that
 * rebuild.
 */
import { catalogTimeBlock, reorderCatalogTimeBlock } from '../domain/catalogReorder';
import { CATALOG_REORDER_MIME, parseDragPayload } from '../domain/dragPayload';

// constants and types
import type { CatalogMatchUpItem, CatalogReorderChange } from '../types';
import type { CatalogReorderMove } from '../domain/catalogReorder';

const CARD = '.spl-matchup-card';
const ACTIVATE = '.spl-matchup-card__activate';

type Edge = CatalogReorderMove['edge'];
interface DropTarget {
  anchor: HTMLElement;
  edge: Edge;
}

export interface CatalogReorderOptions {
  /** The full catalog: a block is renumbered as a whole, including matchUps the filters hide. */
  catalog: () => CatalogMatchUpItem[];
  onReorder: (change: CatalogReorderChange) => void;
}

export interface CatalogReorder {
  /** Make a card in a time group draggable and keyboard-movable within its group. */
  enable(card: HTMLElement, item: CatalogMatchUpItem): void;
  /** True while a drag that started on a reorderable card is in flight. */
  dragging(): boolean;
  /** The cards are about to be rebuilt: forget the drag and the indicator. */
  reset(): void;
  /** The cards were rebuilt: put focus back on a card moved from the keyboard, if the rebuild took it. */
  restoreFocus(): void;
}

/** The cards of the group `card` sits in, in display order. */
function groupCards(card: HTMLElement): HTMLElement[] {
  const group = card.parentElement;
  return group ? Array.from(group.querySelectorAll<HTMLElement>(`:scope > ${CARD}`)) : [];
}

/** Cards in a row (catalog placed below the grid) split left/right; in a column, top/bottom. */
function edgeAt(card: HTMLElement, event: DragEvent): Edge {
  const bounds = card.getBoundingClientRect();
  const direction = card.parentElement ? getComputedStyle(card.parentElement).flexDirection : 'column';
  if (direction.startsWith('row')) return event.clientX < bounds.left + bounds.width / 2 ? 'before' : 'after';
  return event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
}

export function catalogReorder(body: HTMLElement, options: CatalogReorderOptions): CatalogReorder {
  const items = new WeakMap<HTMLElement, CatalogMatchUpItem>();
  let source: HTMLElement | undefined;
  let marked: HTMLElement | undefined;
  let refocus: string | undefined;

  function clearMark(): void {
    if (marked) delete marked.dataset.reorderInsert;
    marked = undefined;
  }

  function mark(target: DropTarget | undefined): void {
    clearMark();
    if (!target) return;
    marked = target.anchor;
    marked.dataset.reorderInsert = target.edge;
  }

  /** Where a drop at the pointer would put the dragged card, or undefined when it would not move it. */
  function dropTarget(event: DragEvent): DropTarget | undefined {
    const group = source?.parentElement;
    const target = event.target instanceof Element ? event.target : null;
    if (!source || !group || !target || !group.contains(target)) return undefined;
    const card = target.closest<HTMLElement>(CARD);
    const cards = groupCards(source);
    const index = cards.indexOf(source);
    if (card && card.parentElement === group) {
      if (card === source) return undefined;
      const edge = edgeAt(card, event);
      const position = cards.indexOf(card);
      // Before the next card, or after the previous one, is where the card already is.
      if (position === index + (edge === 'before' ? 1 : -1)) return undefined;
      return { anchor: card, edge };
    }
    // The group's body past its cards: the end of the group.
    const last = cards.at(-1);
    return last && last !== source ? { anchor: last, edge: 'after' } : undefined;
  }

  function commit(card: HTMLElement, anchor: HTMLElement, edge: Edge): boolean {
    const item = items.get(card);
    const anchorItem = items.get(anchor);
    if (!item?.scheduledTime || !anchorItem) return false;
    const block = catalogTimeBlock(options.catalog(), item.scheduledTime);
    const change = reorderCatalogTimeBlock(block, {
      matchUpId: item.matchUpId,
      anchorMatchUpId: anchorItem.matchUpId,
      edge
    });
    if (!change) return false;
    options.onReorder(change);
    return true;
  }

  // A reorder drag is the catalog's own: it never reaches the panel's "drop here to unschedule".
  body.addEventListener('dragover', (event) => {
    if (!source?.isConnected) return;
    event.stopPropagation();
    const target = dropTarget(event);
    mark(target);
    if (!target) {
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  });
  body.addEventListener('dragleave', (event) => {
    if (!body.contains(event.relatedTarget as Node | null)) clearMark();
  });
  body.addEventListener('drop', (event) => {
    if (!source?.isConnected) return;
    event.stopPropagation();
    const target = dropTarget(event);
    const moving = source;
    clearMark();
    source = undefined;
    if (!target) return;
    const payload = parseDragPayload(event.dataTransfer?.getData(CATALOG_REORDER_MIME));
    if (payload?.type !== 'CATALOG_MATCHUP' || payload.matchUp?.matchUpId !== items.get(moving)?.matchUpId) return;
    event.preventDefault();
    commit(moving, target.anchor, target.edge);
  });

  function onKeydown(card: HTMLElement, event: KeyboardEvent): void {
    if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    // From the card's own body only — a control a consumer put in the card's extra keeps its keys.
    if (!(event.target instanceof Element) || !event.target.closest(ACTIVATE)) return;
    event.preventDefault();
    const cards = groupCards(card);
    const index = cards.indexOf(card);
    const up = event.key === 'ArrowUp';
    const neighbour = cards[up ? index - 1 : index + 1];
    if (!neighbour) return;
    refocus = items.get(card)?.matchUpId;
    if (!commit(card, neighbour, up ? 'before' : 'after')) refocus = undefined;
  }

  function enable(card: HTMLElement, item: CatalogMatchUpItem): void {
    items.set(card, item);
    // A card that can be placed already writes the grid payload on dragstart. One already on a court
    // cannot be placed, so its drag carries the reorder payload only and the grid will not take it.
    const placeable = card.draggable;
    card.draggable = true;
    card.dataset.reorderable = 'true';
    card.addEventListener('dragstart', (event) => {
      if (!event.dataTransfer) return;
      source = card;
      event.dataTransfer.setData(CATALOG_REORDER_MIME, JSON.stringify({ type: 'CATALOG_MATCHUP', matchUp: item }));
      if (placeable) return;
      event.stopPropagation();
      event.dataTransfer.setDragImage(card, card.offsetWidth / 2, 20);
      event.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => {
      if (source === card) source = undefined;
      clearMark();
    });
    const activate = card.querySelector<HTMLElement>(ACTIVATE);
    activate?.setAttribute('aria-keyshortcuts', 'Alt+ArrowUp Alt+ArrowDown');
    card.addEventListener('keydown', (event) => onKeydown(card, event));
  }

  function restoreFocus(): void {
    const matchUpId = refocus;
    refocus = undefined;
    if (!matchUpId) return;
    const active = document.activeElement;
    // Only when the rebuild took focus with it; a focus the operator moved since is theirs.
    if (active && active !== document.body) return;
    for (const card of body.querySelectorAll<HTMLElement>(CARD)) {
      if (items.get(card)?.matchUpId === matchUpId) card.querySelector<HTMLElement>(ACTIVATE)?.focus();
    }
  }

  return {
    enable,
    dragging: () => !!source?.isConnected,
    reset: () => {
      source = undefined;
      clearMark();
    },
    restoreFocus
  };
}
