import { CatalogMatchUpItem, CatalogReorderChange } from '../types';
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
/**
 * Attach reordering to `container`, the element that holds the groups. Marks the container
 * `data-catalog-reorder`, which scopes the insertion marker's styles.
 */
export declare function attachCatalogReorder(container: HTMLElement, options: CatalogReorderOptions): CatalogReorderHandle;
