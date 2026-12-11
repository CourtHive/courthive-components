/**
 * Schedule Page — reordering matchUps within a time block.
 *
 * The catalog reports a move; the consumer writes `timeOrder` and pushes a new catalog. These are the
 * pure halves of that: which matchUps make up a block, and what a move does to it. A move is relative
 * to a neighbour the operator can see, while the block includes matchUps the catalog's search and
 * filters hide, so the block is always resolved from the FULL catalog and renumbered as a whole.
 */
import { groupMatchUpCatalog } from './matchUpCatalogProjections';

// constants and types
import type { CatalogMatchUpItem, CatalogReorderChange } from '../types';

/** A move within one time block: put `matchUpId` immediately before or after `anchorMatchUpId`. */
export interface CatalogReorderMove {
  matchUpId: string;
  anchorMatchUpId: string;
  edge: 'before' | 'after';
}

/**
 * Every catalog item scheduled at `scheduledTime`, in the order the catalog shows them grouped by
 * time (`timeOrder`, then readiness). The catalog's visible group is this list with filtered items
 * removed, in the same relative order.
 */
export function catalogTimeBlock(catalog: CatalogMatchUpItem[], scheduledTime: string): CatalogMatchUpItem[] {
  if (!scheduledTime) return [];
  const block = catalog.filter((item) => item.scheduledTime === scheduledTime);
  return groupMatchUpCatalog(block, 'time').get(scheduledTime) ?? [];
}

function sameOrder(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/**
 * The block's order as the operator sees it: the matchUps in `shown` (the cards on screen, in screen
 * order) take the block's slots that they occupy, in their screen order, and every other matchUp keeps
 * its slot. A list built by the consumer can order its cards differently from the catalog — it may
 * rank readiness its own way — and a move must be read against the order the operator dragged in.
 */
function displayedOrder(blockIds: string[], shown: string[] | undefined): string[] {
  if (!shown?.length) return blockIds;
  const inBlock = new Set(blockIds);
  const visible = [...new Set(shown)].filter((id) => inBlock.has(id));
  const visibleIds = new Set(visible);
  let next = 0;
  return blockIds.map((id) => (visibleIds.has(id) ? visible[next++] : id));
}

/**
 * The change a move makes to a time block (`block` as `catalogTimeBlock` returns it), renumbered
 * 0..n-1 in its new order. `undefined` when there is nothing to report: either matchUp is not in the
 * block, the block does not share one `scheduledTime`, or the move leaves the order as it was.
 *
 * `timeOrders` lists only the matchUps whose value changes, so a move near the end of a block that is
 * already numbered writes a few matchUps rather than all of them. A block that was never ordered is
 * numbered in full on its first move: its displayed order came from readiness, which changes as
 * results arrive, and the operator has now fixed it.
 *
 * `shown`, when given, is the matchUpIds on screen in screen order; the block is read in that order
 * first (see `displayedOrder`), so the move lands where the operator saw it and a move that leaves the
 * screen order as it was reports nothing.
 */
export function reorderCatalogTimeBlock(
  block: CatalogMatchUpItem[],
  move: CatalogReorderMove,
  shown?: string[]
): CatalogReorderChange | undefined {
  const scheduledTime = block[0]?.scheduledTime;
  if (!scheduledTime || block.some((item) => item.scheduledTime !== scheduledTime)) return undefined;

  const current = displayedOrder(
    block.map((item) => item.matchUpId),
    shown
  );
  const ids = new Set(current);
  if (move.matchUpId === move.anchorMatchUpId) return undefined;
  if (!ids.has(move.matchUpId) || !ids.has(move.anchorMatchUpId)) return undefined;

  const order = current.filter((id) => id !== move.matchUpId);
  const anchorIndex = order.indexOf(move.anchorMatchUpId);
  order.splice(move.edge === 'after' ? anchorIndex + 1 : anchorIndex, 0, move.matchUpId);
  if (sameOrder(order, current)) return undefined;
  // Nothing the operator can see moved: only its place among hidden matchUps would, which no gesture asked for.
  if (shown?.length) {
    const onScreen = new Set(shown);
    if (
      sameOrder(
        order.filter((id) => onScreen.has(id)),
        current.filter((id) => onScreen.has(id))
      )
    )
      return undefined;
  }

  const previous = new Map(block.map((item) => [item.matchUpId, item.timeOrder]));
  const timeOrders = order
    .map((matchUpId, timeOrder) => ({ matchUpId, timeOrder }))
    .filter(({ matchUpId, timeOrder }) => previous.get(matchUpId) !== timeOrder);
  return { scheduledTime, order, timeOrders };
}
