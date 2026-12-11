/**
 * Reordering matchUp cards within a time group — for the schedule page's catalog and for any card list
 * a consumer builds itself (cards from `buildMatchUpCard`, one container element per time group).
 *
 * A card opted in with `enable` can be dragged before or after another card in the SAME group (its
 * parent element), or past the group's last card to its end, or moved one place with Alt+ArrowUp /
 * Alt+ArrowDown from its body button. A drop on another group is refused.
 *
 * Nothing is reordered here: a move is reported as the time block's new order, renumbered from the
 * FULL catalog (a block holds matchUps the list does not show), and the consumer writes it and rebuilds
 * its cards. Keyboard focus follows the moved card across that rebuild.
 *
 * Lifecycle: attach once per container and keep the handle while the container lives. On every
 * rebuild, call `reset()` before the old cards go, `enable(card, item)` for each new card in a time
 * group, and `restoreFocus()` once the new cards are in. Cards' own listeners go with the cards;
 * `destroy()` removes the container's, and makes every card enabled through the handle inert.
 */
import { catalogTimeBlock, reorderCatalogTimeBlock } from '../domain/catalogReorder';
import { CATALOG_REORDER_MIME, parseDragPayload } from '../domain/dragPayload';

// constants and types
import type { CatalogMatchUpItem, CatalogReorderChange } from '../types';
import type { CatalogReorderMove } from '../domain/catalogReorder';

const CARD = '.spl-matchup-card';
const ACTIVATE = '.spl-matchup-card__activate';
const KEYSHORTCUTS = 'aria-keyshortcuts';

type Edge = CatalogReorderMove['edge'];
interface DropTarget {
  anchor: HTMLElement;
  edge: Edge;
  axis: 'row' | 'column';
}

export interface CatalogReorderOptions {
  /**
   * The FULL catalog the time blocks are renumbered from — every matchUp at the time, including the
   * ones this list does not show (placed on a court, filtered out, collapsed). Read on each move.
   */
  catalog: () => CatalogMatchUpItem[];
  /** Called once per move. Write `timeOrders` and rebuild the cards; nothing moves until then. */
  onReorder: (change: CatalogReorderChange) => void;
}

export interface CatalogReorderHandle {
  /**
   * Opt a card into reordering within its group. Call for cards in a time group only (an item with a
   * `scheduledTime`); the card's parent element is its group. A card that is already draggable keeps
   * its own dragstart (e.g. a payload for the court grid); one that is not becomes draggable for
   * reordering only. Pass the item the card was built from.
   */
  enable(card: HTMLElement, item: CatalogMatchUpItem): void;
  /**
   * True while a reorder drag is in flight. While it is over the container the container owns it —
   * its `dragover` and `drop` do not propagate — so a drop target AROUND the container (a "drop here
   * to unschedule" panel) should also ignore drags for which this is true.
   */
  dragging(): boolean;
  /** Call before the cards are rebuilt: forgets the drag in flight and clears the insertion marker. */
  reset(): void;
  /** Call after the cards are rebuilt: refocuses a card moved from the keyboard, if the rebuild took focus. */
  restoreFocus(): void;
  /** Remove the container's listeners and make every card enabled through this handle inert. */
  destroy(): void;
}

/** The cards of the group `card` sits in, in display order. */
function groupCards(card: HTMLElement): HTMLElement[] {
  const group = card.parentElement;
  return group ? Array.from(group.querySelectorAll<HTMLElement>(`:scope > ${CARD}`)) : [];
}

/**
 * A group laid out as a flex row splits a card left/right; anything else, top/bottom. `flexDirection`
 * alone is not enough: it computes to `row` on a block element too.
 */
function axisOf(group: HTMLElement | null): DropTarget['axis'] {
  if (!group) return 'column';
  const style = getComputedStyle(group);
  return style.display.endsWith('flex') && style.flexDirection.startsWith('row') ? 'row' : 'column';
}

function edgeAt(card: HTMLElement, event: DragEvent, axis: DropTarget['axis']): Edge {
  const bounds = card.getBoundingClientRect();
  if (axis === 'row') return event.clientX < bounds.left + bounds.width / 2 ? 'before' : 'after';
  return event.clientY < bounds.top + bounds.height / 2 ? 'before' : 'after';
}

/**
 * Attach reordering to `container`, the element that holds the groups. Marks the container
 * `data-catalog-reorder`, which scopes the insertion marker's styles.
 */
export function attachCatalogReorder(container: HTMLElement, options: CatalogReorderOptions): CatalogReorderHandle {
  const items = new WeakMap<HTMLElement, CatalogMatchUpItem>();
  // Whether each enabled card was draggable before, for `destroy`. Weak, so rebuilt cards are not kept.
  const wasDraggable = new WeakMap<HTMLElement, boolean>();
  const listening = new AbortController();
  const { signal } = listening;
  let source: HTMLElement | undefined;
  let marked: HTMLElement | undefined;
  let refocus: string | undefined;
  container.dataset.catalogReorder = 'true';

  function clearMark(): void {
    if (marked) {
      delete marked.dataset.reorderInsert;
      delete marked.dataset.reorderAxis;
    }
    marked = undefined;
  }

  function mark(target: DropTarget | undefined): void {
    clearMark();
    if (!target) return;
    marked = target.anchor;
    marked.dataset.reorderInsert = target.edge;
    marked.dataset.reorderAxis = target.axis;
  }

  /** Where a drop at the pointer would put the dragged card, or undefined when it would not move it. */
  function dropTarget(event: DragEvent): DropTarget | undefined {
    const group = source?.parentElement;
    const target = event.target instanceof Element ? event.target : null;
    if (!source || !group || !target || !group.contains(target)) return undefined;
    const axis = axisOf(group);
    const card = target.closest<HTMLElement>(CARD);
    const cards = groupCards(source);
    const index = cards.indexOf(source);
    if (card && card.parentElement === group) {
      if (card === source) return undefined;
      const edge = edgeAt(card, event, axis);
      const position = cards.indexOf(card);
      // Before the next card, or after the previous one, is where the card already is.
      if (position === index + (edge === 'before' ? 1 : -1)) return undefined;
      return { anchor: card, edge, axis };
    }
    // The group's body past its cards: the end of the group.
    const last = cards.at(-1);
    return last && last !== source ? { anchor: last, edge: 'after', axis } : undefined;
  }

  function commit(card: HTMLElement, anchor: HTMLElement, edge: Edge): boolean {
    const item = items.get(card);
    const anchorItem = items.get(anchor);
    if (!item?.scheduledTime || !anchorItem) return false;
    const block = catalogTimeBlock(options.catalog(), item.scheduledTime);
    const shown = groupCards(card).flatMap((groupCard) => items.get(groupCard)?.matchUpId ?? []);
    const move = { matchUpId: item.matchUpId, anchorMatchUpId: anchorItem.matchUpId, edge };
    const change = reorderCatalogTimeBlock(block, move, shown);
    if (!change) return false;
    options.onReorder(change);
    return true;
  }

  // A reorder drag over the container is the container's own: it never reaches a drop target around it.
  container.addEventListener(
    'dragover',
    (event) => {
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
    },
    { signal }
  );
  container.addEventListener(
    'dragleave',
    (event) => {
      if (!container.contains(event.relatedTarget as Node | null)) clearMark();
    },
    { signal }
  );
  container.addEventListener(
    'drop',
    (event) => {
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
    },
    { signal }
  );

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
    if (signal.aborted || !item.scheduledTime) return;
    items.set(card, item);
    // A card that can be placed already writes the grid payload on dragstart. One already on a court
    // cannot be placed, so its drag carries the reorder payload only and the grid will not take it.
    const placeable = card.draggable;
    card.draggable = true;
    card.dataset.reorderable = 'true';
    card.addEventListener(
      'dragstart',
      (event) => {
        if (!event.dataTransfer) return;
        source = card;
        event.dataTransfer.setData(CATALOG_REORDER_MIME, JSON.stringify({ type: 'CATALOG_MATCHUP', matchUp: item }));
        if (placeable) return;
        event.stopPropagation();
        event.dataTransfer.setDragImage(card, card.offsetWidth / 2, 20);
        event.dataTransfer.effectAllowed = 'move';
      },
      { signal }
    );
    card.addEventListener(
      'dragend',
      () => {
        if (source === card) source = undefined;
        clearMark();
      },
      { signal }
    );
    card.addEventListener('keydown', (event) => onKeydown(card, event), { signal });
    card.querySelector<HTMLElement>(ACTIVATE)?.setAttribute(KEYSHORTCUTS, 'Alt+ArrowUp Alt+ArrowDown');
    wasDraggable.set(card, placeable);
  }

  /** Undo the opt-in on the cards still in the container, so each is the card it was built as. */
  function restoreCards(): void {
    for (const card of container.querySelectorAll<HTMLElement>(CARD)) {
      if (!wasDraggable.has(card)) continue;
      card.draggable = !!wasDraggable.get(card);
      delete card.dataset.reorderable;
      card.querySelector<HTMLElement>(ACTIVATE)?.removeAttribute(KEYSHORTCUTS);
    }
  }

  function restoreFocus(): void {
    const matchUpId = refocus;
    refocus = undefined;
    if (!matchUpId || signal.aborted) return;
    const active = document.activeElement;
    // Only when the rebuild took focus with it; a focus the operator moved since is theirs.
    if (active && active !== document.body) return;
    for (const card of container.querySelectorAll<HTMLElement>(CARD)) {
      if (items.get(card)?.matchUpId === matchUpId) card.querySelector<HTMLElement>(ACTIVATE)?.focus();
    }
  }

  function reset(): void {
    source = undefined;
    clearMark();
  }

  return {
    enable,
    dragging: () => !signal.aborted && !!source?.isConnected,
    reset,
    restoreFocus,
    destroy: () => {
      reset();
      refocus = undefined;
      listening.abort();
      restoreCards();
      delete container.dataset.catalogReorder;
    }
  };
}
