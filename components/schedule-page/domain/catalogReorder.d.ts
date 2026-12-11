import { CatalogMatchUpItem, CatalogReorderChange } from '../types';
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
export declare function catalogTimeBlock(catalog: CatalogMatchUpItem[], scheduledTime: string): CatalogMatchUpItem[];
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
export declare function reorderCatalogTimeBlock(block: CatalogMatchUpItem[], move: CatalogReorderMove, shown?: string[]): CatalogReorderChange | undefined;
